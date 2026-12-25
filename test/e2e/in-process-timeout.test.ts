import { once } from 'node:events';
import { createServer } from 'node:net';
import {
  fixtures,
  readReturnedValue,
  readSummaries,
  runInProcess,
  runScript,
} from '../__utils__/nested-run.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

await describe('Test file that times out', async () => {
  await it('fails and lets the next file run', async () => {
    const { exitCode, output } = await runInProcess(
      '',
      `--timeout=300 ${fixtures}/nested/slow ${fixtures}/other/passing`
    );
    const [beforeSummary] = output.split('PASS ›');

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.deepStrictEqual(
      readSummaries(output),
      ['PASS › 1   FAIL › 1'],
      'Both files need to be in the summary'
    );
    assert.doesNotMatch(
      beforeSummary,
      /slow success/,
      'The run must not wait for the file'
    );
  });

  await it('fails after a file that faked the timers', async () => {
    const { exitCode, output } = await runInProcess(
      'faked-timers',
      `--timeout=1000 ${fixtures}/caller ${fixtures}/nested/slow`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.match(
      output,
      /Timeout: test file exceeded/,
      'The reason needs to be reported'
    );
  });
});

await describe('Test file that times out during a nested run', async () => {
  for (const { scenario, description } of [
    { scenario: 'slow', description: 'its nested run' },
    { scenario: 'slow-process', description: 'its isolated nested run' },
    { scenario: 'slow-setup', description: 'a nested run still in its setup' },
    {
      scenario: 'unawaited-hanging',
      description: 'a nested run it left behind',
    },
    { scenario: 'leaving', description: 'a run its nested run left behind' },
    { scenario: 'consecutive', description: 'the run that would come next' },
    { scenario: 'endless', description: 'a nested run that it never leaves' },
    {
      scenario: 'slow-faked-timers',
      description: 'a nested run after faking the timers',
    },
    {
      scenario: 'blocking',
      description: 'a nested run that is also timing out',
    },
  ]) {
    await it(`stops ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `--timeout=300 ${fixtures}/caller ${fixtures}/other/passing`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.deepStrictEqual(
        readSummaries(output),
        ['PASS › 1   FAIL › 1'],
        'The summary needs only the files of the run'
      );
      assert.doesNotMatch(
        output,
        /nested.test/,
        'Nothing needs to come from the nested run'
      );
    });
  }

  await it('ends the process of an isolated nested run', async () => {
    const output = await runScript('timeout', 'long-process');

    assert.match(
      output,
      /nested process ended by SIGTERM/,
      'The nested process must not go on by itself'
    );
  });

  await it('ends the process of a stopped nested run when the script exits before it', async () => {
    const events: string[] = [];
    const server = createServer((socket) => {
      events.push('connected');
      socket.on('data', (data) => events.push(String(data)));
      socket.on('error', () => {});
    }).listen(0, '127.0.0.1');

    await once(server, 'listening');

    const address = server.address();
    const port = typeof address === 'object' ? address?.port : undefined;
    const closing = once(server, 'close');

    await runScript('stubborn-process-exit', 'stubborn-process', {
      PORT: String(port),
    });
    server.close();
    await closing;

    assert.deepStrictEqual(
      events,
      ['connected'],
      'The nested process must not go on by itself'
    );
  });

  await it('does not wait for another nested run when its time ends between two of them', async () => {
    const output = await runScript('timeout-between-runs', 'pausing-suite');

    assert.strictEqual(
      readReturnedValue(output),
      '0',
      'The second nested run must not finish'
    );
  });

  await it('keeps the test that called the nested run in its result', async () => {
    const { output } = await runInProcess(
      'slow',
      `--timeout=300 ${fixtures}/caller`
    );

    assert.match(
      output,
      /^ {2}✘ nested code$/m,
      'The nested run needs to return a failure'
    );
  });

  await it('keeps failing when its code goes on and starts another run', async () => {
    const { exitCode } = await runInProcess(
      'pausing',
      `--timeout=300 ${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
  });

  for (const { scenario, expected, description } of [
    {
      scenario: 'clean-up',
      expected: /^ {2}nested hook\n {2}nested teardown\n(?! *nested)/m,
      description: 'a nested run inside its own result',
    },
    {
      scenario: 'clean-up-process',
      expected: /^ *nested hook\n *nested teardown\n(?! *nested)/m,
      description: 'an isolated nested run',
    },
  ]) {
    await it(`cleans up after ${description}`, async () => {
      const output = await runScript('timeout', scenario);

      assert.match(
        output,
        expected,
        'The hook and the plugin need to run once, in order'
      );
      assert.doesNotMatch(output, /◯/, 'The hook needs to run in silence');
    });
  }

  for (const { scenario, description } of [
    { scenario: 'slow-first-setup', description: 'ends' },
    { scenario: 'slow-failing-setup', description: 'fails' },
  ]) {
    await it(`cleans up only the plugins that had started when the setup in progress ${description}`, async () => {
      const output = await runScript('starts', scenario);

      assert.deepStrictEqual(
        output.match(/^(?:first|second) \w+$/gm),
        ['first teardown'],
        'Nothing else needs to run after the setup'
      );
    });
  }

  for (const { scenario, expected, description } of [
    {
      scenario: 'slow-setup',
      expected: 'run,caller',
      description: 'a nested run after its setup',
    },
    {
      scenario: 'slow-discovery',
      expected: 'run,caller',
      description: 'a nested run after its discovery',
    },
    {
      scenario: 'slow-hook',
      expected: 'run,caller,run',
      description: 'a nested file after its hook',
    },
    {
      scenario: 'slow-hook-process',
      expected: 'run,caller,run',
      description: 'an isolated nested file after its hook',
    },
  ]) {
    await it(`does not start ${description}`, async () => {
      const output = await runScript('starts', scenario);

      assert.strictEqual(
        readReturnedValue(output),
        expected,
        'Nothing needs to start after the timeout'
      );
    });
  }

  for (const { scenario, description } of [
    { scenario: 'failing-hook', description: 'in a hook that fails' },
    {
      scenario: 'slow-setup-missing',
      description: 'before looking for a path that does not exist',
    },
    { scenario: 'leaving', description: 'along with a run of its own' },
    { scenario: 'endless', description: 'and its file never gives up' },
  ]) {
    await it(`gives the output to the next run when a nested run is stopped ${description}`, async () => {
      const output = await runScript('run-after-timeout', scenario);

      assert.match(
        output,
        /● other test/,
        'The default reporter needs to receive the next run'
      );
      assert.match(
        output,
        /✔ slow success/,
        'The nested run must not take the output of the next run'
      );
      assert.deepStrictEqual(
        readSummaries(output),
        ['PASS › 2   FAIL › 1'],
        'The output needs to belong to the next run'
      );
    });
  }
});

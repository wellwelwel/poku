import {
  fixtures,
  readFailedFiles,
  readReturnedValue,
  readSummaries,
  runInProcess,
  runScript,
} from '../__utils__/nested-run.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

await describe('Test file that times out without isolation', async () => {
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

  for (const { scenario, description } of [
    { scenario: 'slow-files', description: 'its nested run goes on' },
    {
      scenario: 'slow-process',
      description: 'its isolated nested run goes on',
    },
    {
      scenario: 'unawaited-hanging',
      description: 'a nested run that it left behind never ends',
    },
  ]) {
    await it(`fails without anything else in the summary when ${description}`, async () => {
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
        /in-process-nested-run\Wnested/,
        'The files of the nested run must not be reported'
      );
    });
  }

  await it('keeps failing when its code goes on and starts another run', async () => {
    const { exitCode } = await runInProcess(
      'pausing',
      `--timeout=300 ${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
  });

  for (const { scenario, description } of [
    { scenario: 'slow', description: 'its nested run ends' },
    {
      scenario: 'slow-deeper',
      description: 'its nested run leaves another one behind',
    },
  ]) {
    await it(`leaves the next file with its own failure when ${description}`, async () => {
      const { output } = await runInProcess(
        scenario,
        `--timeout=500 ${fixtures}/caller ${fixtures}/other/failing-first`
      );

      assert.match(
        output,
        /\d\) .*failing-first/,
        'The end of the nested run must not clear the failure'
      );
    });
  }

  for (const { scenario, description } of [
    { scenario: 'slow', description: 'passes' },
    { scenario: 'slow-hook', description: 'ends without starting its file' },
    {
      scenario: 'slow-hook-process',
      description: 'ends without starting its isolated file',
    },
    { scenario: 'failing-late', description: 'fails' },
    {
      scenario: 'expected-late-failure',
      description: 'fails, as its code expects',
    },
  ]) {
    await it(`does not reach the next files when its nested run ${description}`, async () => {
      const { output } = await runInProcess(
        scenario,
        `--debug --timeout=500 ${fixtures}/caller ${fixtures}/other/lasting ${fixtures}/other/failing-first`
      );

      assert.deepStrictEqual(
        readSummaries(output),
        ['PASS › 1   FAIL › 2'],
        'Each file needs to keep its own result'
      );
      assert.deepStrictEqual(
        readFailedFiles(output),
        ['caller', 'other'],
        'The run needs to list only its own failures'
      );
      assert.match(
        output,
        /lasting\Wother\.test\.\w+ › [\s\S]*✔ other success/,
        'The output needs to stay in the result of its file'
      );
      assert.match(
        output,
        /nested file closed/,
        'The nested run needs to call its own hook'
      );
    });
  }

  for (const { runs, scenario, expected, description } of [
    {
      runs: 'timeout-during-setup',
      scenario: 'slow-setup',
      expected: '1',
      description: 'does not let its nested run start after its setup',
    },
    {
      runs: 'timeout-file-starts',
      scenario: 'slow-hook-process',
      expected: '2',
      description:
        'does not let its nested run open an isolated file after its hook',
    },
    {
      runs: 'timeout-hooks',
      scenario: 'slow-files',
      expected: '3',
      description: 'does not let its nested run open another file',
    },
    {
      runs: 'timeout-hooks',
      scenario: 'slow-process',
      expected: '3',
      description: 'does not let its nested run open another isolated file',
    },
    {
      runs: 'timeout-duration',
      scenario: 'slow',
      expected: 'true',
      description: 'keeps the duration of its run',
    },
  ]) {
    await it(description, async () => {
      const { output } = await runScript(runs, scenario);

      assert.strictEqual(
        readReturnedValue(output),
        expected,
        `The run needs to return ${expected}`
      );
    });
  }

  await it('does not let its nested run open another file during a later isolated run', async () => {
    const { output } = await runScript(
      'isolated-run-after-timeout',
      'slow-files-code'
    );

    assert.strictEqual(
      readReturnedValue(output),
      '1',
      'The later run needs to call its hook only for its own file'
    );
    assert.match(
      output,
      /nested run returned 1/,
      'The nested run must not pass without running every file'
    );
  });

  await it('leaves the exit code to the script when a nested file never ends', async () => {
    const { exitCode, output } = await runScript('timeout', 'hanging-alone');

    assert.strictEqual(
      readReturnedValue(output),
      '1',
      'The run needs to return its failure'
    );
    assert.strictEqual(exitCode, 0, 'The script needs to choose its code');
  });

  await it('gives the output to the next run when a nested file is still in its hook', async () => {
    const { output } = await runScript('run-after-timeout', 'slow-hook');

    assert.match(
      output,
      /✔ slow success[\s\S]*✔ other success[\s\S]*● other test[\s\S]*PASS ›/,
      'The default reporter needs to print the next run'
    );
  });
});

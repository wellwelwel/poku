import {
  fixtures,
  runCaller,
  runInProcess,
  runScript,
} from '../__utils__/nested-run.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { getRuntime } from '../../src/parsers/get-runtime.js';

await describe('Process that ends during a run without isolation', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { scenario, description } of [
      {
        scenario: 'failing-first-exiting',
        description: 'the file itself has failed',
      },
      {
        scenario: 'exiting-before-retry',
        description: 'an attempt that a retry has not repeated',
      },
      {
        scenario: 'exiting-before-recovery',
        description: 'a failure that a retry has not recovered',
      },
      {
        scenario: 'exiting-before-suite-recovery',
        description: 'a suite that a retry has not recovered',
      },
      {
        scenario: 'exiting-after-failing-file',
        description: 'another nested file has failed',
      },
      {
        scenario: 'exiting-after-before-each',
        description: 'the hook before another nested file has failed',
      },
      {
        scenario: 'exiting-after-after-each',
        description: 'the hook after another nested file has failed',
      },
      {
        scenario: 'exiting-between-files',
        description: 'a failure while no file is running',
      },
      {
        scenario: 'exiting-itself-before-retry',
        description: 'a nested run that a retry has not repeated',
      },
      {
        scenario: 'exiting-itself-before-recovery',
        description: 'a failure that the file exits without recovering',
      },
    ]) {
      await it(`fails when the process ends after ${description} with ${isolation} isolation`, async () => {
        const { exitCode } = await runCaller(scenario, isolation);

        assert.strictEqual(exitCode, 1, 'The file needs to fail');
      });
    }

    for (const { scenario, description } of [
      {
        scenario: 'exiting-after-expected-run',
        description: 'a run that returned its failure',
      },
      {
        scenario: 'exiting-after-recovery',
        description: 'an attempt that a retry has repeated',
      },
    ]) {
      await it(`passes when the process ends after ${description} with ${isolation} isolation`, async () => {
        const { exitCode } = await runCaller(scenario, isolation);

        assert.strictEqual(exitCode, 0, 'The file needs to pass');
      });
    }
  }

  for (const { scenario, reason, description } of [
    {
      scenario: 'missing',
      reason: /ENOENT/,
      description: 'a path that does not exist',
    },
    {
      scenario: 'fail-fast',
      reason: /✘ nested failure/,
      description: 'the first failure of a run that fails fast',
    },
  ]) {
    await it(`fails and shows ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `${fixtures}/caller`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(output, reason, 'The reason needs to be printed');
    });
  }

  for (const { scenario, paths, failure, description } of [
    {
      scenario: 'failing-first-exiting',
      paths: `${fixtures}/caller`,
      failure: 'calling',
      description: 'the calling file before the nested run',
    },
    {
      scenario: 'failing-suite-exiting',
      paths: `${fixtures}/caller`,
      failure: 'calling',
      description: 'a suite that is not awaited',
    },
    {
      scenario: 'failing-beside-exiting',
      paths: `${fixtures}/caller`,
      failure: 'calling',
      description: 'the calling file beside the nested run',
    },
    {
      scenario: 'exiting',
      paths: `${fixtures}/other/failing ${fixtures}/caller`,
      failure: 'other',
      description: 'a file that ended before the calling one',
    },
    {
      scenario: '',
      paths: `${fixtures}/other/failing ${fixtures}/nested/exiting`,
      failure: 'other',
      description: 'a file that ended before the one that exits',
    },
    {
      scenario: 'exiting-after-file',
      paths: `${fixtures}/caller`,
      failure: 'nested',
      description: 'a nested file as soon as it ends',
    },
    {
      scenario: 'exiting-after-isolated-file',
      paths: `${fixtures}/caller`,
      failure: 'nested',
      description: 'an isolated nested file as soon as it ends',
    },
    {
      scenario: 'exiting-after-isolated-suite',
      paths: `${fixtures}/caller`,
      failure: 'nested',
      description: 'an isolated suite that a plugin runs before another one',
    },
    {
      scenario: 'exiting-in-no-exit-run',
      paths: `${fixtures}/caller`,
      failure: 'nested',
      description: 'a run that has not returned its code yet',
    },
    {
      scenario: 'exiting-after-exit-event',
      paths: `${fixtures}/caller`,
      failure: 'nested',
      description: 'a run that goes on after an exit event emitted by hand',
    },
  ]) {
    await it(`keeps the failure of ${description}`, async () => {
      const { exitCode, output } = await runInProcess(scenario, paths);

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(
        output,
        new RegExp(`✘ ${failure} failure[\\s\\S]*✔ nested success`),
        'The nested file needs to exit after the failure'
      );
    });
  }

  for (const { runs, description } of [
    {
      runs: 'exiting-after-file',
      description: 'its first file as soon as it ends',
    },
    {
      runs: 'exiting-after-isolated-suite',
      description: 'an isolated suite that a plugin runs before its first file',
    },
  ]) {
    await it(`keeps the failure of ${description} in a script`, async () => {
      const { exitCode } = await runScript(runs, '');

      assert.strictEqual(exitCode, 1, 'The script needs to fail');
    });
  }

  await it('keeps the code of a file that emits beforeExit and then exits', async () => {
    const { exitCode } = await runInProcess(
      'emitting-before-exit',
      `${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 0, 'The run needs to pass');
  });

  await it('leaves out what a quiet nested run printed', async () => {
    const { output } = await runInProcess(
      'exiting-in-quiet-run',
      `${fixtures}/caller`
    );

    assert.match(
      output,
      /✔ calling success/,
      'The calling file needs to print'
    );
    assert.doesNotMatch(
      output,
      /nested success/,
      'The quiet run needs to print nothing'
    );
  });

  await it('prints nothing in quiet mode', async () => {
    const { exitCode, output } = await runInProcess(
      'failing-first-exiting',
      `--quiet ${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.strictEqual(output, '', 'The output needs to be empty');
  });

  await it('prints nothing in quiet mode when only the nested run is not quiet', async () => {
    const { output } = await runInProcess(
      'exiting-in-loud-run',
      `--quiet ${fixtures}/caller`
    );

    assert.strictEqual(output, '', 'The output needs to be empty');
  });

  if (getRuntime() !== 'deno') {
    for (const { scenario, file, description } of [
      {
        scenario: 'hanging',
        file: 'nested',
        description: 'a nested file never ends',
      },
      {
        scenario: 'unawaited-hanging',
        file: 'nested',
        description: 'a nested file of a run that is not awaited never ends',
      },
      {
        scenario: 'hanging-hook',
        file: 'nested',
        description: 'the hook of a nested file never ends',
      },
      {
        scenario: 'hanging-setup',
        file: 'caller',
        description: 'the setup of a nested run never ends',
      },
    ]) {
      await it(`fails and shows the open file when ${description}`, async () => {
        const { exitCode, output } = await runInProcess(
          scenario,
          `${fixtures}/caller`
        );

        assert.strictEqual(exitCode, 1, 'The run needs to fail');
        assert.match(
          output,
          new RegExp(`● Pending: test file never ended › .*\\W${file}\\.test`),
          'The file needs to be printed'
        );
      });
    }

    await it('fails without printing in quiet mode when a nested file never ends', async () => {
      const { exitCode, output } = await runInProcess(
        'hanging',
        `--quiet ${fixtures}/caller`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.strictEqual(output, '', 'The output needs to be empty');
    });
  }
});

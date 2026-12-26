import {
  fixtures,
  readFailedFiles,
  readReturnedValue,
  readSummaries,
  runInProcess,
  runScript,
} from '../__utils__/nested-run.test.js';
import { runFixture } from '../__utils__/run-fixture.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { getRuntime } from '../../src/parsers/get-runtime.js';

const runCaller = (scenario: string, isolation: string) =>
  runFixture(
    'in-process-nested-run/caller/caller',
    `--isolation=${isolation}`,
    { SCENARIO: scenario }
  );

await describe('Run without isolation whose test file starts a nested run', async () => {
  for (const { scenario, description } of [
    { scenario: 'no-exit', description: 'runs that do not exit' },
    { scenario: 'pattern', description: 'a run with a test name pattern' },
    { scenario: 'reporter', description: 'a run with another reporter' },
    {
      scenario: 'faked-timers',
      description: 'an unawaited run of a file that faked the timers',
    },
  ]) {
    await it(`reports a failing file after ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `${fixtures}/caller ${fixtures}/other/failing`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.strictEqual(
        readSummaries(output)?.pop(),
        'PASS › 1   FAIL › 1',
        'The summary needs only the files of the run'
      );
      assert.match(
        output,
        /● other test/,
        'The reporter of the run needs to receive the later test'
      );
    });
  }

  await it('passes when the calling file expects the nested run to fail', async () => {
    const { exitCode, output } = await runInProcess(
      'suite',
      `${fixtures}/caller ${fixtures}/other/passing`
    );

    assert.strictEqual(exitCode, 0, 'The run needs to pass');
    assert.deepStrictEqual(
      readSummaries(output),
      ['PASS › 2   FAIL › 0'],
      'The summary needs only the files of the run'
    );
  });

  await it('does not make the nested run fail fast too', async () => {
    const { exitCode, output } = await runInProcess(
      'expected-failure',
      `--failFast ${fixtures}/caller ${fixtures}/other/passing`
    );

    assert.strictEqual(exitCode, 0, 'The run needs to pass');
    assert.doesNotMatch(
      output,
      /failFast/,
      'The nested run needs to go on after a failure'
    );
  });

  await it('keeps its summary apart from the one of the nested run', async () => {
    const { output } = await runInProcess(
      'pattern',
      `${fixtures}/other/passing ${fixtures}/caller`
    );

    assert.deepStrictEqual(
      readSummaries(output),
      ['PASS › 1   FAIL › 0', 'PASS › 2   FAIL › 0'],
      'Each summary needs only the files of its own run'
    );
  });

  await it('keeps its failures apart from the ones of the nested run', async () => {
    const { output } = await runInProcess(
      'expected-failure',
      `${fixtures}/other/failing ${fixtures}/caller`
    );

    assert.deepStrictEqual(
      readFailedFiles(output),
      ['nested', 'other'],
      'Each run needs to list only its own failures'
    );
  });
});

await describe('Test file that starts a nested run', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`keeps its hooks and its output with ${isolation} isolation`, async () => {
      const { exitCode, events } = await runCaller('suite', isolation);

      assert.strictEqual(exitCode, 0, 'The file needs to pass');
      assert.deepStrictEqual(
        events.map((event) => event.trim()),
        [
          '◌ calling suite',
          '◌ expects a failure',
          '✔ nested code [success]',
          '● expects a failure [success]',
          '◌ expects its hooks',
          '✔ hook calls [success]',
          '● expects its hooks [success]',
          '● calling suite [success]',
        ],
        'The failure of the nested run must not reach the file'
      );
    });

    await it(`passes when it expects the uncaught errors of a nested run with ${isolation} isolation`, async () => {
      const { exitCode, events } = await runCaller('uncaught', isolation);
      const passingTest = [
        '◌ expects uncaught errors',
        '✔ nested code [success]',
        '● expects uncaught errors [success]',
      ];

      assert.strictEqual(exitCode, 0, 'The file needs to pass');
      assert.deepStrictEqual(
        events.map((event) => event.trim()),
        [
          ...passingTest,
          '◌ calling suite',
          ...passingTest,
          '● calling suite [success]',
          ...passingTest,
          '✔ listener count [success]',
        ],
        'The errors must not reach a test, a suite, or a capture of the file'
      );
    });

    await it(`shows which nested test fails inside its suite with ${isolation} isolation`, async () => {
      const { events } = await runCaller('uncaught-in-suite', isolation);

      assert.deepStrictEqual(
        events.map((event) => event.trim()),
        [
          '◌ calling suite',
          '◌ nested test',
          '● nested test [fail]',
          '◌ nested test',
          '● nested test [fail]',
          '● calling suite [success]',
        ],
        'Only the nested test needs to receive its uncaught error'
      );
    });

    await it(`keeps the totals that the reporter of a nested run received with ${isolation} isolation`, async () => {
      const { exitCode } = await runCaller('kept-totals', isolation);

      assert.strictEqual(exitCode, 0, 'The file needs to pass');
    });

    await it(`shows a failing suite as failed after its nested run passes with ${isolation} isolation`, async () => {
      const { events } = await runCaller('failing-suite', isolation);

      assert.strictEqual(
        events.pop()?.trim(),
        '● calling suite [fail]',
        'The suite needs to keep the failure of its test'
      );
    });

    await it(`fails when a nested file exits before a retry recovers its failure with ${isolation} isolation`, async () => {
      const { exitCode } = await runCaller(
        'exiting-before-recovery',
        isolation
      );

      assert.strictEqual(exitCode, 1, 'The file needs to fail');
    });
  }

  for (const { scenario, title, description } of [
    {
      scenario: 'uncaught-after',
      title: 'leaves an error after a nested run',
      description: 'after a nested run',
    },
    {
      scenario: 'uncaught-after-suite',
      title: 'leaves an error after its suite',
      description: 'after a suite that ends during a nested run',
    },
  ]) {
    await it(`fails with an uncaught error of its own ${description}`, async () => {
      const { exitCode, events } = await runCaller(scenario, 'none');

      assert.strictEqual(exitCode, 1, 'The file needs to fail');
      assert.strictEqual(
        events.pop()?.trim(),
        `● ${title} [fail]`,
        'The test needs to receive its own uncaught error'
      );
    });
  }

  for (const { scenario, description } of [
    {
      scenario: 'uncaught-last',
      description: 'before an uncaught exception',
    },
    {
      scenario: 'uncaught-first',
      description: 'after an uncaught exception',
    },
    {
      scenario: 'unhandled-first',
      description: 'after an unhandled rejection',
    },
  ]) {
    await it(`receives the same errors of its own when a nested run comes ${description}`, async () => {
      const [alone, besideRun] = await Promise.all(
        [scenario, `${scenario}-beside-run`].map((name) =>
          runCaller(name, 'none')
        )
      );

      assert.notStrictEqual(
        alone.nativeErrors,
        0,
        'The errors need to be printed'
      );
      assert.strictEqual(
        besideRun.nativeErrors,
        alone.nativeErrors,
        'Each error needs to be printed as many times as without the nested run'
      );
    });
  }

  await it('keeps its hooks and its result when only the nested run has no isolation', async () => {
    const { exitCode } = await runCaller('nested-in-process', 'process');

    assert.strictEqual(exitCode, 0, 'The file needs to pass');
  });

  for (const { scenario, options, description } of [
    {
      scenario: 'repeated',
      options: '',
      description: 'the code of each run of the same file',
    },
    {
      scenario: 'only',
      options: '--only',
      description: 'its own exclusive suite',
    },
    {
      scenario: 'retried',
      options: '',
      description: 'the recovery of a retried nested run',
    },
    {
      scenario: 'retried-code',
      options: '',
      description: 'the code of a nested run inside a retry',
    },
    {
      scenario: 'passing-beside',
      options: '',
      description: 'its own result when a nested run is left behind',
    },
  ]) {
    await it(`keeps ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `${options} ${fixtures}/caller`
      );

      assert.strictEqual(exitCode, 0, 'The run needs to pass');
      assert.strictEqual(
        readSummaries(output)?.pop(),
        'PASS › 1   FAIL › 0',
        'The calling file needs to pass'
      );
    });
  }

  await it('leaves its nested run with the configured reporter when a plugin of that run asks for the default one', async () => {
    const { output } = await runInProcess(
      'setup-reporter',
      `--debug ${fixtures}/caller`
    );

    assert.match(
      output,
      /own reporter received nested test/,
      'The configured reporter needs to receive the nested test'
    );
  });

  await it('fails alone when a nested run left behind is still running', async () => {
    const { exitCode, output } = await runInProcess(
      'failing-beside',
      `${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.match(
      output,
      /nested run returned 0/,
      'The failure needs to count only for the calling file'
    );
  });

  await it('keeps its reporter for the test around a nested run with another one', async () => {
    const { output } = await runInProcess(
      'reporter-around',
      `--debug ${fixtures}/caller`
    );

    assert.match(
      output,
      /● calling test/,
      'The reporter of the file needs to receive the end of its test'
    );
  });

  await it('keeps what it prints to stderr in its result', async () => {
    const { output } = await runInProcess(
      'stderr',
      `--debug ${fixtures}/caller`
    );

    assert.match(
      output,
      /^ {2}printed to stderr$/m,
      'The reporter needs to receive the output'
    );
  });

  for (const { scenario, options, description } of [
    {
      scenario: 'failing',
      options: '--filter=caller',
      description: 'outside the filter of the outer run',
    },
    {
      scenario: 'failing',
      options: '--exclude=failing',
      description: 'excluded from the outer run',
    },
    {
      scenario: 'unawaited-failing',
      options: '',
      description: 'started by a suite that is not awaited',
    },
    {
      scenario: 'unawaited-consecutive',
      options: '',
      description: 'started after another one by a suite that is not awaited',
    },
    {
      scenario: 'failing-first',
      options: '',
      description: 'left behind after the file itself has failed',
    },
    {
      scenario: 'failing-first-awaited',
      options: '',
      description: 'that passes after the file itself has failed',
    },
    {
      scenario: 'failing-first-hook',
      options: '',
      description: 'whose hook fails after the file itself has failed',
    },
    {
      scenario: 'failing-run-first',
      options: '',
      description: 'that passes after another one has failed',
    },
    {
      scenario: 'failing-first-retried',
      options: '',
      description: 'retried after the file itself has failed',
    },
    {
      scenario: 'failing-after-pattern',
      options: '',
      description: 'whose name pattern leaves out a failing test of the file',
    },
    {
      scenario: 'failing-after-plugin-run',
      options: '',
      description: 'whose name pattern outlives the run that its plugin starts',
    },
    {
      scenario: 'failing-run-after-no-exit',
      options: '',
      description: 'that fails after another one that does not exit',
    },
    {
      scenario: 'failing-run-beside',
      options: '',
      description: 'left behind beside another one that passes',
    },
  ]) {
    await it(`fails with a nested run ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `${options} ${fixtures}/caller`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.strictEqual(
        readSummaries(output)?.pop(),
        'PASS › 0   FAIL › 1',
        'The calling file needs to fail'
      );
    });
  }
});

await describe('Programmatic run without isolation', async () => {
  for (const { runs, scenario, expected, description } of [
    {
      runs: 'caller',
      scenario: 'failing',
      expected: '1',
      description: 'fails with a nested run even when it does not exit',
    },
    {
      runs: 'later-run',
      scenario: 'pattern',
      expected: '1',
      description: 'does not receive the options of an earlier nested run',
    },
    {
      runs: 'start-time',
      scenario: 'no-exit',
      expected: 'true',
      description: 'keeps its start time after a nested run',
    },
    {
      runs: 'path-forms',
      scenario: '',
      expected: '1,1,0,0',
      description: 'runs a file each time, by its absolute or relative path',
    },
    {
      runs: 'many-callers',
      scenario: 'no-exit',
      expected: '0',
      description:
        'does not cause warnings when many of its files start nested runs',
    },
    {
      runs: 'default-reporter',
      scenario: 'default-reporter',
      expected: '1',
      description:
        'receives the tests of a nested run that asks for the default reporter',
    },
    {
      runs: 'outer-plugin',
      scenario: 'no-exit',
      expected: 'setup,teardown',
      description: 'does not run its plugins again for its nested runs',
    },
    {
      runs: 'after-captured-run',
      scenario: 'captured',
      expected: '0',
      description: 'keeps its reporter after an earlier captured nested run',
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

  await it('does not give the reporter of a nested run to isolated files', async () => {
    const { output } = await runScript('later-isolated-run', 'reporter-name');

    assert.match(
      output,
      /other title/,
      'The default reporter needs to print the title'
    );
  });
});

await describe('Process that ends during a nested run', async () => {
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

  await it('keeps an earlier failure of the calling file', async () => {
    const { exitCode, output } = await runInProcess(
      'failing-first-exiting',
      `${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.match(
      output,
      /✘ calling failure[\s\S]*✔ nested success/,
      'What each open file printed needs to be shown, in order'
    );
  });

  for (const { scenario, description } of [
    {
      scenario: 'failing-suite-exiting',
      description: 'a suite that is not awaited',
    },
    {
      scenario: 'failing-beside-exiting',
      description: 'the calling file beside the nested run',
    },
  ]) {
    await it(`keeps the failure of ${description}`, async () => {
      const { exitCode, output } = await runInProcess(
        scenario,
        `${fixtures}/caller`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(
        output,
        /✘ calling failure[\s\S]*✔ nested success/,
        'The nested file needs to exit after the failure'
      );
    });
  }

  await it('keeps the code of a file that emits beforeExit and then exits', async () => {
    const { exitCode } = await runInProcess(
      'emitting-before-exit',
      `${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 0, 'The run needs to pass');
  });

  await it('prints nothing in quiet mode', async () => {
    const { exitCode, output } = await runInProcess(
      'failing-first-exiting',
      `--quiet ${fixtures}/caller`
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.strictEqual(output, '', 'The output needs to be empty');
  });

  if (getRuntime() !== 'deno')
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
});

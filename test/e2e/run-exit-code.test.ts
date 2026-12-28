import { ext, inspectCLI, stripAnsi } from '../__utils__/capture-cli.test.js';
import { reportLines } from '../__utils__/report-lines.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { runner } from '../../src/parsers/get-runner.js';

const runScript = (scenario: string, isolation: string) =>
  inspectCLI(
    [
      ...runner(`_.${ext}`),
      `test/__fixtures__/e2e/run-exit-code/runs.${ext}`,
      isolation,
      scenario,
    ].join(' ')
  );

await describe('Exit code after a run that passes', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { scenario, exitCode, description } of [
      {
        scenario: 'failing-run',
        exitCode: 1,
        description: 'the failure of an earlier run',
      },
      {
        scenario: 'failing-test',
        exitCode: 1,
        description: 'the failure of an earlier test',
      },
      {
        scenario: 'custom-code',
        exitCode: 2,
        description: 'the code that the script chose',
      },
      {
        scenario: 'error-in-hook',
        exitCode: 1,
        description: 'the failure of an uncaught error in its own hook',
      },
      {
        scenario: 'passing-run-in-hook',
        exitCode: 1,
        description: 'the failure of the run whose hook started it',
      },
      {
        scenario: 'run-beside',
        exitCode: 1,
        description: 'the failure of a run that ends beside it',
      },
    ]) {
      await it(`keeps ${description} with ${isolation} isolation`, async () => {
        const result = await runScript(scenario, isolation);

        assert.strictEqual(result.exitCode, exitCode);
      });
    }

    await it(`is 0 for the script when nothing failed with ${isolation} isolation`, async () => {
      const { stdout } = await runScript('passing', isolation);

      assert.match(stripAnsi(stdout), /^exit code: 0$/m);
    });
  }
});

await describe('Exit code after a run that fails', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`is 0 when the script asks for it with ${isolation} isolation`, async () => {
      const { exitCode } = await runScript('explicit-zero', isolation);

      assert.strictEqual(exitCode, 0);
    });
  }
});

await describe('Run that fails inside a retry', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { scenario, description } of [
      {
        scenario: 'retried-run',
        description: 'repeated',
      },
      {
        scenario: 'retried-run-from-outside',
        description: 'repeated by a test that starts outside the retry',
      },
    ]) {
      await it(`is recovered when it is ${description} with ${isolation} isolation`, async () => {
        const { exitCode } = await runScript(scenario, isolation);

        assert.strictEqual(exitCode, 0);
      });
    }

    for (const { scenario, exitCode, suites, description } of [
      {
        scenario: 'retried-suite',
        exitCode: 0,
        suites: ['● suite [fail]', '● suite [success]'],
        description: 'only in the attempt that fails',
      },
      {
        scenario: 'exhausted-retry',
        exitCode: 1,
        suites: ['● suite [fail]', '● suite [fail]'],
        description: 'in every attempt when none passes',
      },
    ]) {
      await it(`fails its suite ${description} with ${isolation} isolation`, async () => {
        const result = await runScript(scenario, isolation);

        assert.strictEqual(result.exitCode, exitCode);
        assert.deepStrictEqual(
          reportLines(result.stdout)
            .map((line) => line.trim())
            .filter((line) => line.startsWith('●')),
          suites
        );
      });
    }
  }
});

await describe('Run that fails inside a capture', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`fails even when the capture is discarded inside a retry with ${isolation} isolation`, async () => {
      const { exitCode } = await runScript('discarded-capture', isolation);

      assert.strictEqual(exitCode, 1);
    });
  }
});

await describe('Exit code that a reporter receives', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`counts the earlier failures only at the exit with ${isolation} isolation`, async () => {
      const { stdout } = await runScript('reported-codes', isolation);

      assert.deepStrictEqual(stdout.match(/^(run|exit): \d$/gm), [
        'run: 0',
        'exit: 0',
        'run: 1',
        'exit: 1',
        'run: 0',
        'exit: 1',
      ]);
    });
  }
});

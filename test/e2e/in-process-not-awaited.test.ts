import {
  readFailedFiles,
  readSummaries,
  runScenario,
} from '../__utils__/nested-run.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { getRuntime } from '../../src/parsers/get-runtime.js';

const fixtures = 'test/__fixtures__/e2e/in-process-not-awaited';

const runLoose = (scenario: string, options: string) =>
  runScenario(
    scenario,
    `${fixtures}/loose ${fixtures}/healthy --debug ${options}`
  );

await describe('Suites and tests that nothing awaits', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { scenario, options = '' } of [
      { scenario: 'test' },
      { scenario: 'untitled test' },
      { scenario: 'suite' },
      { scenario: 'suite with a test' },
      { scenario: 'suite that awaits none of its tests' },
      { scenario: 'function with consecutive tests' },
      { scenario: 'test before a failure of the file' },
      { scenario: 'retry without tests' },
      { scenario: 'retry with a delay' },
      { scenario: 'captured retry with a delay' },
      { scenario: 'test that starts after other steps' },
      { scenario: 'test that goes on when the process is about to end' },
      { scenario: 'test whose hook fails' },
      { scenario: 'run of a hanging file' },
      { scenario: 'test beside a run' },
      { scenario: 'only test', options: '--only' },
      { scenario: 'only suite', options: '--only' },
      { scenario: 'slow test', options: '--timeout=1000' },
    ]) {
      await it(`fail their own file: ${scenario}, with ${isolation} isolation`, async () => {
        const { exitCode, output } = await runLoose(
          scenario,
          `--isolation=${isolation} ${options}`
        );

        assert.strictEqual(exitCode, 1, 'The run needs to fail');
        assert.deepStrictEqual(
          readSummaries(output),
          ['PASS › 1   FAIL › 1'],
          'The next file needs to pass'
        );
        assert.deepStrictEqual(
          readFailedFiles(output),
          ['loose'],
          'The failure needs to count for the file that started it'
        );
      });
    }

    for (const scenario of [
      'passing test',
      'hanging test',
      'hanging test beside a slow listener',
      'test that fakes the ticks',
    ]) {
      await it(`let the run pass: ${scenario}, with ${isolation} isolation`, async () => {
        const { exitCode, output } = await runLoose(
          scenario,
          `--isolation=${isolation}`
        );

        assert.strictEqual(exitCode, 0, 'The run needs to pass');
        assert.deepStrictEqual(
          readSummaries(output),
          ['PASS › 2   FAIL › 0'],
          'Both files need to pass'
        );
      });
    }
  }

  await it('reach the time limit when they never end', async () => {
    const { exitCode, output } = await runLoose(
      'hanging test',
      '--isolation=none --timeout=1000'
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.deepStrictEqual(
      readFailedFiles(output),
      ['loose'],
      'The time limit needs to fail only the file that never ends'
    );
  });

  await it('do not repeat the time limit of the file around them', async () => {
    const { output } = await runScenario(
      '',
      `${fixtures}/pending --isolation=none --timeout=1000`
    );

    assert.match(
      output,
      /Timeout: test file exceeded 1000ms limit\n/,
      'The result of the file needs to show the time limit'
    );
    assert.doesNotMatch(
      output,
      /Timeout: .*Timeout: /,
      'The time limit must not be shown twice'
    );
  });

  for (const scenario of [
    'test that clears the exit code',
    'failed test before one that ends the process',
    'failure of the file after a test that ends the process',
  ]) {
    await it(`do not hide what had already failed: ${scenario}`, async () => {
      const { exitCode } = await runLoose(scenario, '--isolation=none');

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
    });
  }

  await it('count for the file that called their run when they fail after it', async () => {
    const { exitCode, output } = await runLoose(
      'run whose test fails after it',
      '--isolation=none'
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.deepStrictEqual(
      readFailedFiles(output),
      ['loose'],
      'The next file needs to pass'
    );
  });

  await it('do not change the code of a later file that ends the process', async () => {
    const { exitCode } = await runScenario(
      'hanging test',
      `${fixtures}/loose ${fixtures}/exiting --isolation=none`
    );

    assert.strictEqual(exitCode, 0, 'The code of the file needs to be kept');
  });

  await it('fail the run when a nested run that they started never ends', async () => {
    const { exitCode, output } = await runLoose(
      'run that never ends',
      '--isolation=none'
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.match(
      output,
      /Pending: test file never ended › .*loose/,
      'The output needs to name the file that never ended'
    );
  });

  if (getRuntime() !== 'deno')
    await it('fail the run when the file around them never ends', async () => {
      const { exitCode, output } = await runScenario(
        '',
        `${fixtures}/pending ${fixtures}/healthy --isolation=none`
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(
        output,
        /Pending: test file never ended › .*pending/,
        'The run must not stop in silence'
      );
    });

  if (getRuntime() === 'node')
    await it('fail the run instead of holding it when their file stops the clock', async () => {
      const { exitCode, output } = await runLoose(
        'run while the clock is stopped',
        '--isolation=none'
      );

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(
        output,
        /Pending: test file never ended › .*loose/,
        'The output needs to name the file that never ended'
      );
    });

  await it('end with a retry that finishes beside a run', async () => {
    const { exitCode, output } = await runLoose(
      'retry that ends beside a run',
      '--isolation=none --timeout=1000'
    );

    assert.strictEqual(exitCode, 0, 'The run needs to pass');
    assert.match(
      output,
      /PASS › 2 +FAIL › 0/,
      'A retry that has ended must not hold its file'
    );
  });

  for (const { scenario, options = '' } of [
    { scenario: 'test beside an open timer', options: '--timeout=1000' },
    { scenario: 'retry beside an open timer', options: '--timeout=1000' },
    { scenario: 'run that times out', options: '--timeout=1000' },
    { scenario: 'test that opens a timer when the process is about to end' },
  ]) {
    await it(`do not hold the next file with what they leave open: ${scenario}`, async () => {
      const { exitCode, output } = await runLoose(
        scenario,
        `--isolation=none ${options}`
      );

      assert.strictEqual(exitCode, 0, 'The run needs to pass');
      assert.deepStrictEqual(
        readSummaries(output),
        ['PASS › 2   FAIL › 0'],
        'What is still open must not hold the run'
      );
    });
  }

  await it('show what they printed when they end the process', async () => {
    const { exitCode, output } = await runLoose(
      'exiting test',
      '--isolation=none'
    );

    assert.strictEqual(exitCode, 1, 'The code of the test needs to be kept');
    assert.match(
      output,
      /✔ late success/,
      'The output of the test needs to be printed'
    );
  });
});

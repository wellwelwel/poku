import { stripAnsi } from '../__utils__/capture-cli.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { skipUnlessBuilt } from '../__utils__/skip-unless-built.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { inspectPoku } from '../../src/modules/plugins.js';

skipUnlessBuilt();

const runInLibBuild = (command: string) =>
  inspectPoku({
    bin: 'lib/bin/index.js',
    command,
    spawnOptions: {
      cwd: 'test/__fixtures__/e2e/lib-build/in-process-bundles',
    },
  });

const runInProcess = (command: string) =>
  runInLibBuild(`--isolation=none ${command}`);

await describe('CommonJS and ESM bundles in the same process', async () => {
  await it('leave assertions to the default reporter when the configured one has no assertion hooks', async () => {
    const { exitCode, stdout } = await runInProcess(
      '--config=without-assertion-hooks.config.mjs assertion.test.cjs'
    );

    assert.strictEqual(exitCode, 0, 'The CommonJS file needs to pass');
    assert.match(
      stripAnsi(stdout),
      /✔ CommonJS assertion/,
      'The default reporter needs to print the assertion'
    );
  });

  await it('hold back the events of the captures of both', async () => {
    const { stdout } = await runInProcess(
      '--config=recorder.config.mjs captured-esm.test.mjs captured-later-cjs.test.mjs'
    );

    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'run success: before the ESM report',
        'run test start: ESM test',
        'run test end: ESM test',
        'run passed file: captured-esm.test.mjs',
        'run success: before the CommonJS report',
        'run test start: CommonJS test',
        'run test end: CommonJS test',
        'run passed file: captured-later-cjs.test.mjs',
      ],
      'A bundle loaded after the first capture needs to hold back its events too'
    );
  });

  await it('run a CommonJS file again after a nested run of the other bundle', async () => {
    const { exitCode, stdout } = await runInProcess(
      'cjs-nested-run.test.mjs failing.test.cjs'
    );

    assert.strictEqual(exitCode, 1, 'The failing file needs to exit with 1');
    assert.match(
      stripAnsi(stdout),
      /✘ repeated CommonJS failure/,
      'The file needs to run instead of passing without running'
    );
  });

  await it('wait for a CommonJS suite that cannot be awaited', async () => {
    const { exitCode, stdout } = await runInProcess(
      'late-failure.test.cjs assertion.test.cjs'
    );

    assert.strictEqual(exitCode, 1, 'The failing suite needs to exit with 1');
    assert.match(
      stripAnsi(stdout),
      /PASS › 1 +FAIL › 1/,
      'The failure needs to count for its own file'
    );
  });

  await it('return the code of a CommonJS run whose file fakes the timers', async () => {
    const { stdout } = await runInLibBuild('cjs-run-with-fake-timers.test.cjs');

    assert.match(
      stripAnsi(stdout),
      /✔ CommonJS run returned 1/,
      'The run needs to end instead of stopping without an answer'
    );
  });

  await it('print a CommonJS failure that happens after an ESM nested run', async () => {
    const { exitCode, stdout } = await runInLibBuild(
      'failure-after-nested-run.test.mjs'
    );

    assert.strictEqual(exitCode, 1, 'The failing file needs to exit with 1');
    assert.match(
      stripAnsi(stdout),
      /✘ CommonJS failure/,
      'The reporter of the nested run must not hide the failure'
    );
  });

  await it('show once the reason of a CommonJS assertion that fails an ESM test', async () => {
    const { stdout } = await runInLibBuild(
      'failure-of-the-other-bundle.test.mjs --reporter=focus'
    );

    assert.deepStrictEqual(
      stdout.match(/CommonJS reason/g),
      ['CommonJS reason'],
      'A bundle needs to know what the other one has already shown'
    );
  });
});

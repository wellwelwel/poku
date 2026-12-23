import { stripAnsi } from '../__utils__/capture-cli.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { skipUnlessBuilt } from '../__utils__/skip-unless-built.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { inspectPoku } from '../../src/modules/plugins.js';

skipUnlessBuilt();

const runInProcess = (command: string) =>
  inspectPoku({
    bin: 'lib/bin/index.js',
    command: `--isolation=none ${command}`,
    spawnOptions: {
      cwd: 'test/__fixtures__/e2e/lib-build/in-process-bundles',
    },
  });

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
});

import { ext, inspectPoku, stripAnsi } from '../__utils__/capture-cli.test.js';
import { assert, describe, it } from '../../src/modules/index.js';

const cwd = 'test/__fixtures__/e2e/assertion-reasons';

const run = async (command: string) => {
  const { exitCode, stdout, stderr } = await inspectPoku(command, { cwd });
  const reasons = stripAnsi(stdout + stderr).match(/(?<=reason of ).+/g) ?? [];

  return { exitCode, reasons };
};

await describe('Reason of an assertion error', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`is shown once with ${isolation} isolation`, async () => {
      const { exitCode, reasons } = await run(
        `every-origin.test.${ext} --reporter=focus --isolation=${isolation}`
      );

      assert.strictEqual(exitCode, 1, 'The file needs to fail');
      assert.deepStrictEqual(
        reasons,
        [
          'a test',
          'a frozen error',
          'a suite',
          'an exhausted retry',
          'an unhandled rejection',
          'an uncaught exception',
          'an uncaught Poku assertion',
          'a reported capture',
          'an outcome thrown without its report',
          'an uncaught error in a discarded capture',
          'a hook',
          'the top level',
        ],
        'Each failure that counts needs to show its reason once'
      );
    });

    await it(`stays out of a file that recovers, with ${isolation} isolation`, async () => {
      const { exitCode, reasons } = await run(
        `recovered.test.${ext} --isolation=${isolation}`
      );

      assert.strictEqual(exitCode, 0, 'The file needs to pass');
      assert.deepStrictEqual(reasons, [], 'A file that passes needs no reason');
    });
  }

  await it('is shown by each file that fails with the same error, without isolation', async () => {
    const { reasons } = await run(
      'shared-failure/failing shared-failure/calling --reporter=focus --isolation=none'
    );

    assert.deepStrictEqual(
      reasons,
      [
        'a shared failure',
        'the calling file',
        'a shared failure',
        'a shared failure',
      ],
      'A file needs to know only what it has shown itself'
    );
  });

  await it('is shown when a plugin stops the run', async () => {
    const { exitCode, reasons } = await run(
      '--config=failing-plugin.config.js'
    );

    assert.strictEqual(exitCode, 1, 'The run needs to fail');
    assert.deepStrictEqual(reasons, ['a plugin'], 'The run needs a reason');
  });
});

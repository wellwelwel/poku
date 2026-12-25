import {
  inspectPoku,
  isBuild,
  stripAnsi,
} from '../__utils__/capture-cli.test.js';
import { readReturnedValue, runScript } from '../__utils__/nested-run.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';

if (isBuild) skip();

await describe('Run with a test file that starts nested runs', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`prints the assertions of its files whatever the reporter of each nested run with ${isolation} isolation`, async () => {
      const { exitCode, stdout } = await inspectPoku(
        `--isolation=${isolation} --sequential caller.test.ts later.test.ts`,
        { cwd: 'test/__fixtures__/e2e/nested-run-reporter' }
      );
      const printedAssertions = stripAnsi(stdout)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('✔'));

      assert.strictEqual(exitCode, 0, 'The files need to pass');
      assert.deepStrictEqual(
        printedAssertions,
        [
          '✔ after a run with silent assertions',
          '✔ after a run without assertion hooks',
          '✔ after a run without isolation',
          '✔ in a later file',
        ],
        'A nested run must not take over the assertions of the outer run'
      );
    });
  }
});

await describe('Run whose plugin starts a nested run', async () => {
  await it('keeps its configured reporter when the nested run asks for the default one', async () => {
    const { stdout } = await inspectPoku(
      '--config=plugin.config.ts outer.test.ts',
      { cwd: 'test/__fixtures__/e2e/nested-run-reporter' }
    );

    assert.match(
      stdout,
      /reporter received file: outer\.test\.ts/,
      'The configured reporter needs to receive the files of its own run'
    );
  });

  await it('leaves every event of its files to the reporter of the nested run with none isolation', async () => {
    const { stdout } = await inspectPoku(
      '--config=setup-run.config.ts --isolation=none outer.test.ts',
      { cwd: 'test/__fixtures__/e2e/nested-run-reporter' }
    );

    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'setup run file: nested.test.ts',
        'setup run success: outer assertion',
        'setup run file: outer.test.ts',
      ],
      'The assertions need to follow the reporter that receives the files'
    );
  });

  for (const isolation of ['process', 'none']) {
    await it(`exits when the nested run asks for it with ${isolation} isolation`, async () => {
      const output = await runScript('setup-exit', isolation);

      assert.strictEqual(
        readReturnedValue(output),
        'undefined after 2 exits',
        'The run needs to follow the options that the nested run leaves'
      );
    });
  }
});

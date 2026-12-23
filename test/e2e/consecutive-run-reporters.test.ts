import { env } from 'node:process';
import {
  ext,
  inspectCLI,
  isBuild,
  stripAnsi,
} from '../__utils__/capture-cli.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';
import { runner } from '../../src/parsers/get-runner.js';

if (isBuild) skip();

const runConsecutively = async (
  options: string[],
  inheritedReporter = 'poku'
) => {
  const { stdout } = await inspectCLI(
    [...runner(`_.${ext}`), 'runs.ts', ...options].join(' '),
    {
      cwd: 'test/__fixtures__/e2e/consecutive-run-reporters',
      env: { ...env, POKU_REPORTER: inheritedReporter },
    }
  );

  return { events: receivedEvents(stdout), output: stripAnsi(stdout) };
};

await describe('Reporter of a programmatic run that follows one with a custom reporter', async () => {
  for (const { isolation, firstRunEvents } of [
    { isolation: 'process', firstRunEvents: ['file: first.test.ts'] },
    {
      isolation: 'none',
      firstRunEvents: ['assertion: first run', 'file: first.test.ts'],
    },
  ]) {
    await it(`is the default one when the run asks for it with ${isolation} isolation`, async () => {
      const { events, output } = await runConsecutively([isolation, 'poku']);

      assert.deepStrictEqual(
        events,
        firstRunEvents,
        'The custom reporter must not receive the second run'
      );
      assert.match(
        output,
        /✔ second run/,
        'The default reporter needs to print the second run'
      );
    });
  }

  await it('is the inherited one when the run asks for the default', async () => {
    const { events, output } = await runConsecutively(
      ['process', 'poku'],
      'dot'
    );

    assert.deepStrictEqual(
      events,
      ['file: first.test.ts'],
      'The custom reporter must not receive the second run'
    );
    assert.match(
      output,
      /^\.$/m,
      'The dot reporter needs to print the second run'
    );
  });

  await it('is still the custom one when the run sets no reporter', async () => {
    const { events } = await runConsecutively(['process']);

    assert.deepStrictEqual(
      events,
      ['file: first.test.ts', 'file: second.test.ts'],
      'The custom reporter needs to receive both runs'
    );
  });
});

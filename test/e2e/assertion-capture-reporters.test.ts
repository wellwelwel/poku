import { env } from 'node:process';
import {
  ext,
  inspectCLI,
  inspectPoku,
  isBuild,
} from '../__utils__/capture-cli.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';
import { runner } from '../../src/parsers/get-runner.js';

if (isBuild) skip();

const cwd = 'test/__fixtures__/e2e/assertion-capture-reporters';

const runScript = (...script: string[]) =>
  inspectCLI([...runner(`_.${ext}`), ...script].join(' '), { cwd });

await describe('Reporter events inside an assertion capture', async () => {
  for (const { reporter, description } of [
    { reporter: 'plain', description: 'a plain reporter' },
    { reporter: 'inherited', description: 'a reporter that inherits hooks' },
    { reporter: 'frozen', description: 'a frozen reporter' },
    {
      reporter: 'unchangeable',
      description: 'a reporter that rejects changes',
    },
  ]) {
    await it(`reach ${description} only when reported, in order`, async () => {
      const { stdout } = await inspectPoku(
        '--config=reporter.config.js --isolation=none every-event.test.ts',
        { cwd, env: { ...env, CAPTURE_REPORTER: reporter } }
      );

      assert.deepStrictEqual(
        receivedEvents(stdout),
        [
          'run success: before the report',
          'run suite start: captured suite',
          'run test start: captured test',
          'run success: captured assertion',
          'run test end: captured test',
          'run todo: captured todo',
          'run skip: captured skip',
          'run retry start: 1',
          'run success: retried assertion',
          'run retry end: 1',
          'run suite end: captured suite',
          'run title: captured title',
          'run test start: inner test',
          'run test end: inner test',
          'run success: outer assertion',
          'run passed file: every-event.test.ts',
        ],
        'The capture needs to hold back and replay every event'
      );
    });
  }

  await it('reach the reporter of a later run only when reported', async () => {
    const { stdout } = await runScript('consecutive-runs.ts');

    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'first run success: before the report',
        'first run test start: captured',
        'first run test end: captured',
        'first run passed file: first.test.ts',
        'second run success: before the report',
        'second run test start: captured',
        'second run test end: captured',
        'second run passed file: second.test.ts',
      ],
      'The capture needs to hold back events from the reporter of each run'
    );
  });

  for (const { isolation, eventsBeforeReport } of [
    { isolation: 'process', eventsBeforeReport: [] },
    {
      isolation: 'none',
      eventsBeforeReport: [
        'captured run test start: failing test',
        'captured run test end: failing test',
      ],
    },
  ]) {
    await it(`include the file results of a captured run with ${isolation} isolation`, async () => {
      const { stdout } = await runScript('captured-run.ts', isolation);

      assert.deepStrictEqual(
        receivedEvents(stdout),
        [
          ...eventsBeforeReport,
          'report',
          'captured run failed file: failing.test.ts',
        ],
        'The report needs to deliver the result that the file had'
      );
    });
  }

  await it('keep the totals that a captured run had when it ended', async () => {
    const { stdout } = await runScript('captured-run-totals.ts');

    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'later run passed file: second.test.ts',
        'totals: 1 passed, own time: true',
        'totals: 1 passed, own time: true',
      ],
      'A run that happens before the report must not change the totals'
    );
  });

  await it('leave out the calls and changes that a plugin makes on the reporter of a captured run', async () => {
    const { stdout } = await runScript('captured-run-plugin.ts');

    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'captured run todo: direct call',
        'report',
        'decorated',
        'captured run passed file: first.test.ts',
      ],
      'The plugin needs to work on the reporter of the run, not on a held back one'
    );
  });
});

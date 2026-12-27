import {
  readReturnedValue,
  readSummaries,
  runScript,
} from '../__utils__/nested-run.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

await describe('Programmatic runs that overlap without isolation', async () => {
  for (const { runs, scenario, expected, description } of [
    {
      runs: 'overlapping-failure',
      scenario: '',
      expected: '0,1,0',
      description: 'fail alone',
    },
    {
      runs: 'overlapping-caller',
      scenario: 'failing-beside-setup',
      expected: '1,0',
      description: 'fail alone beside a nested run that is left behind',
    },
    {
      runs: 'overlapping-waiting-caller',
      scenario: 'failing-beside-setup',
      expected: '1,0',
      description:
        'fail alone when a file opens while they wait for a nested run',
    },
    {
      runs: 'overlapping-timeout',
      scenario: 'hanging-alone',
      expected: '1,0',
      description: 'time out alone',
    },
    {
      runs: 'beside-timeout',
      scenario: 'hanging-alone',
      expected: '1,0',
      description: 'pass after a file around them has timed out',
    },
    {
      runs: 'beside-timeout-failing-last',
      scenario: 'hanging-alone',
      expected: '1,1',
      description: 'fail after a file around them has timed out',
    },
    {
      runs: 'beside-timeout-files',
      scenario: 'hanging-alone',
      expected: '1,1',
      description: 'do not pass without running every file',
    },
    {
      runs: 'beside-timeout-hook',
      scenario: 'hanging-alone',
      expected: '1,1',
      description: 'do not pass when a file ends in its hook',
    },
    {
      runs: 'beside-timeout-process-hook',
      scenario: 'hanging-alone',
      expected: '1,1',
      description: 'do not pass when an isolated file ends in its hook',
    },
    {
      runs: 'beside-timeout-setup',
      scenario: 'hanging-alone',
      expected: '1,1',
      description: 'do not pass when their setup is too slow to run any file',
    },
  ]) {
    await it(description, async () => {
      const { output } = await runScript(runs, scenario);

      assert.strictEqual(
        readReturnedValue(output),
        expected,
        'Each run needs to return its own code'
      );
    });
  }

  for (const { runs, description } of [
    { runs: 'overlapping-runs', description: 'one of them ends first' },
    {
      runs: 'overlapping-hook',
      description: 'one ends during the hook of the other',
    },
  ]) {
    await it(`give the output back when ${description}`, async () => {
      const { output } = await runScript(runs, '');

      assert.deepStrictEqual(
        readSummaries(output),
        ['PASS › 2   FAIL › 0'],
        'The summary of both runs needs to be printed'
      );
      assert.match(
        output,
        /✔ slow success/,
        'The assertion needs to reach the reporter of its own run'
      );
    });
  }
});

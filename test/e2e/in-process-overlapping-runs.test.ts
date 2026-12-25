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
      scenario: 'pausing',
      expected: '0,1',
      description: 'return their own codes during a nested run',
    },
    {
      runs: 'overlapping-timeout',
      scenario: 'hanging-alone',
      expected: '1,0',
      description: 'time out alone',
    },
    {
      runs: 'overlapping-chain',
      scenario: 'slow',
      expected: '1,1,1',
      description: 'fail when they are taken for runs of a file that times out',
    },
  ]) {
    await it(description, async () => {
      const output = await runScript(runs, scenario);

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
      const output = await runScript(runs, '');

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

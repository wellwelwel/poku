import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { retry } from '../../src/modules/helpers/retry.js';
import { sleep } from '../../src/modules/helpers/wait-for.js';

const countStackLines = async (run: typeof it | typeof describe) => {
  const { stackTraceLimit } = Error;

  let lines: number | undefined;

  await sleep(1);

  Error.stackTraceLimit = Number.POSITIVE_INFINITY;
  run(() => {
    lines = new Error('stack').stack?.split('\n').length;
  });
  Error.stackTraceLimit = stackTraceLimit;

  return lines;
};

await describe('A finished retry', async () => {
  const testLines = await countStackLines(it);
  const suiteLines = await countStackLines(describe);

  await retry(2, () => sleep(1));

  const nextTestLines = await countStackLines(it);
  const nextSuiteLines = await countStackLines(describe);

  it('adds nothing to the stack of the tests that follow', () => {
    assert.ok(testLines, 'Has a stack');
    assert.strictEqual(nextTestLines, testLines, 'Same stack');
  });

  it('adds nothing to the stack of the suites that follow', () => {
    assert.ok(suiteLines, 'Has a stack');
    assert.strictEqual(nextSuiteLines, suiteLines, 'Same stack');
  });
});

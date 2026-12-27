import { AsyncResource } from 'node:async_hooks';
import { assert, it, retry, sleep } from '../../../../src/modules/index.js';

const outside = new AsyncResource('outside');

let runs = 0;

const countRun = () => {
  runs++;

  assert.strictEqual(runs, 2, 'second run');
};

await retry(2, async () => {
  outside.runInAsyncScope(() => it('test', countRun));
  await sleep(100);
});

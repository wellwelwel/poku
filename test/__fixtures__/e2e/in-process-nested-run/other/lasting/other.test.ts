import { AsyncResource } from 'node:async_hooks';
import { assert, it, retry } from '../../../../../../src/modules/index.js';

const outside = new AsyncResource('outside');

let attempts = 0;

await retry({ attempts: 2, delay: 300 }, () =>
  outside.runInAsyncScope(() =>
    it('other test', () => {
      attempts++;

      assert.strictEqual(attempts, 2, 'other success');
    })
  )
);

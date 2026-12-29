import { strict as nodeAssert } from 'node:assert';
import { describe, retry } from '../../../../src/modules/index.js';

let attempts = 0;

await retry(2, () =>
  describe('suite', () => {
    attempts++;
    nodeAssert.strictEqual(attempts, 2, 'reason of a recovered attempt');
  })
);

import { assert, sleep } from '../../../../../../src/modules/index.js';

await sleep(300);

assert.strictEqual(1, 2, 'late failure');

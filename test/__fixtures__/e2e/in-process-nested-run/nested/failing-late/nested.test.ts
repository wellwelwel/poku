import { assert, sleep } from '../../../../../../src/modules/index.js';

await sleep(600);

assert.strictEqual(1, 2, 'late failure');

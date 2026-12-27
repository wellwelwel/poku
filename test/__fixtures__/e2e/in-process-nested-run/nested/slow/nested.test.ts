import { assert, sleep } from '../../../../../../src/modules/index.js';

await sleep(600);

assert.ok(true, 'slow success');

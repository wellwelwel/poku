import { assert, it, sleep } from '../../../../../../src/modules/index.js';

await sleep(500);

it('other test', () => {
  assert.strictEqual(1, 2, 'other failure');
});

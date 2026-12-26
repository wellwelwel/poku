import { assert, it, sleep } from '../../../../../../src/modules/index.js';

it('other test', () => {
  assert.strictEqual(1, 2, 'other failure');
});

await sleep(300);

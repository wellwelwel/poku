import { assert, it, sleep } from '../../../../../src/modules/index.js';

it('passing test', () => sleep(20));

it('failing test', async () => {
  await sleep(100);
  assert.ok(false, 'late failure');
});

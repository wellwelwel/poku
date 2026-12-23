import { assert, it } from '../../../../src/modules/index.js';

it('failing test', () => {
  assert.strictEqual(1, 2, 'failing assertion');
});

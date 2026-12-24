import { assert, describe, it } from '../../../../../../src/modules/index.js';

describe('nested suite', () => {
  it('nested test', () => {
    assert.ok(true, 'nested success');
  });

  assert.strictEqual(1, 2, 'nested failure');
});

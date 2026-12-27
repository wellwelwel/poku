import { assert, describe, it } from '../../../../../../src/modules/index.js';

describe.only('nested suite', () => {
  it('nested test', () => {
    assert.ok(true, 'nested success');
  });
});

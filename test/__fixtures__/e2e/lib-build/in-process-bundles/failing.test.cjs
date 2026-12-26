const { assert, it } = require('../../../../../lib/modules/index.cjs');

it('CommonJS test', () => {
  assert.strictEqual(1, 2, 'repeated CommonJS failure');
});

const {
  assert,
  describe,
  it,
  sleep,
} = require('../../../../../lib/modules/index.cjs');

describe(async () => {
  await it('late CommonJS test', async () => {
    await sleep(50);
    assert.ok(false, 'late CommonJS failure');
  });
});

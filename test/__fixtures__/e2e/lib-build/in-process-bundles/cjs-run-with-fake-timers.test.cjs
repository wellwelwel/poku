const { assert, poku } = require('../../../../../lib/modules/index.cjs');

poku('fake-timers.test.cjs', {
  isolation: 'none',
  noExit: true,
  quiet: true,
}).then((code) => {
  assert.strictEqual(code, 1, `CommonJS run returned ${code}`);
});

const { assert, poku } = require('../../../../../lib/modules/index.cjs');

poku('fake-timers.test.cjs', {
  isolation: 'none',
  noExit: true,
  quiet: true,
  timeout: 2000,
}).then((code) => {
  assert.strictEqual(code, 0, `CommonJS run returned ${code}`);
});

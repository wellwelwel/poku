import { assert, it } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';

await captureAssertions(() => assert.ok(true, 'discarded assertion'));

const passing = await captureAssertions(() =>
  it('captured test', () => {
    assert.ok(true, 'captured assertion');
  })
);
const failing = await captureAssertions(() =>
  assert.strictEqual(1, 2, 'captured failure')
);

assert.ok(true, 'assertion before the report');
passing.report();
failing.report();

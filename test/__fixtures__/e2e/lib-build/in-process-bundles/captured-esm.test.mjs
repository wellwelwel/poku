import { assert, it } from '../../../../../lib/modules/index.js';
import { captureAssertions } from '../../../../../lib/modules/plugins.js';

const captured = await captureAssertions(() => it('ESM test', () => {}));

assert.ok(true, 'before the ESM report');
captured.report();

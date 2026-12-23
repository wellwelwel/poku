import { assert, it } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';

const captured = await captureAssertions(() => it('captured', () => {}));

assert.ok(true, 'before the report');
captured.report();

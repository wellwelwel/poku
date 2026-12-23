import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { assert, it } = require('../../../../../lib/modules/index.cjs');
const { captureAssertions } = require('../../../../../lib/modules/plugins.cjs');

const captured = await captureAssertions(() => it('CommonJS test', () => {}));

assert.ok(true, 'before the CommonJS report');
captured.report();

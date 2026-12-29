import { createRequire } from 'node:module';
import { it } from '../../../../../lib/modules/index.js';

const require = createRequire(import.meta.url);

const { assert } = require('../../../../../lib/modules/index.cjs');

await it('ESM test', () => {
  assert.fail('CommonJS reason');
});

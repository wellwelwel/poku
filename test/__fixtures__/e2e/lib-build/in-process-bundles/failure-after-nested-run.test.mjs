import { createRequire } from 'node:module';
import { poku } from '../../../../../lib/modules/index.js';
import { createReporter } from '../../../../../lib/modules/plugins.js';

const require = createRequire(import.meta.url);

await poku('assertion.test.cjs', {
  reporter: createReporter({ onAssertionFailure: () => {} }),
  noExit: true,
});

const { assert } = require('../../../../../lib/modules/index.cjs');

assert.strictEqual(1, 2, 'CommonJS failure');

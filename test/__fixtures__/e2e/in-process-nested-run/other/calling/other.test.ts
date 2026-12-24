import { assert, poku } from '../../../../../../src/modules/index.js';

const code = await poku(
  'test/__fixtures__/e2e/in-process-nested-run/nested/slow',
  { timeout: 0, noExit: true }
);

assert.strictEqual(code, 0, 'nested code');

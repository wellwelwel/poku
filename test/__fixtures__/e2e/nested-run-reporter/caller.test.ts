import type { Configs } from '../../../../src/@types/poku.js';
import { assert, poku } from '../../../../src/modules/index.js';
import { createReporter } from '../../../../src/modules/plugins.js';

const silentAssertions = createReporter({ onAssertionSuccess: () => {} });
const withoutAssertionHooks = createReporter({
  onAssertionSuccess: undefined,
  onAssertionFailure: undefined,
});

const runNested = (configs: Configs) =>
  poku('nested.test.ts', { ...configs, noExit: true });

await runNested({ reporter: silentAssertions });
assert.ok(true, 'after a run with silent assertions');

await runNested({ reporter: withoutAssertionHooks });
assert.ok(true, 'after a run without assertion hooks');

await runNested({ reporter: silentAssertions, isolation: 'none' });
assert.ok(true, 'after a run without isolation');

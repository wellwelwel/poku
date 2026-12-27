import { poku } from '../../../../../src/modules/index.js';

await poku('test/__fixtures__/e2e/in-process-not-awaited/hanging', {
  noExit: true,
});
await new Promise(() => {});

import { poku } from '../../../../../../src/modules/index.js';

const run = poku('test/__fixtures__/e2e/in-process-nested-run/nested/hanging');
const end = Date.now() + 500;

while (Date.now() < end);

await run;

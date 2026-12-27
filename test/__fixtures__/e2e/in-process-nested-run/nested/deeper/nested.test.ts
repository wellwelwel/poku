import { poku, sleep } from '../../../../../../src/modules/index.js';

poku('test/__fixtures__/e2e/in-process-nested-run/nested/hanging');

await sleep(600);

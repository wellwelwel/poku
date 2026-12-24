import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { poku } = require('../../../../../lib/modules/index.cjs');

await poku('failing.test.cjs', { noExit: true, quiet: true });

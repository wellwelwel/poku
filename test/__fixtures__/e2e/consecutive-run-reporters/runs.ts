import type { Configs } from '../../../../src/@types/poku.js';
import process from 'node:process';
import { poku } from '../../../../src/modules/index.js';
import { createReporter } from '../../../../src/modules/plugins.js';

const [isolation, laterReporter] = process.argv.slice(2);
const received: string[] = [];
const laterConfigs: Configs = laterReporter ? { reporter: laterReporter } : {};

await poku('first.test.ts', {
  reporter: createReporter({
    onAssertionSuccess: ({ message }) => {
      received.push(`assertion: ${message}`);
    },
    onFileResult: ({ path }) => {
      received.push(`file: ${path.relative}`);
    },
  }),
  isolation,
  noExit: true,
});

await poku('second.test.ts', { ...laterConfigs, isolation, noExit: true });

for (const event of received) console.log(`reporter received ${event}`);

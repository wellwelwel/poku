import process from 'node:process';
import { it, sleep } from '../../../../src/modules/index.js';

for (let index = 0; index < 4; index++)
  await it('prints after losing its output', () => sleep(100));

process.exit(2);

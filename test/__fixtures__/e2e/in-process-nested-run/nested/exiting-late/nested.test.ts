import process from 'node:process';
import { assert, sleep } from '../../../../../../src/modules/index.js';

await sleep(300);

assert.ok(true, 'nested success');
process.exit();

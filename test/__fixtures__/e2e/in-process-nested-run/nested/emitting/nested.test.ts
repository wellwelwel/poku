import process from 'node:process';
import { assert, sleep } from '../../../../../../src/modules/index.js';

process.emit('beforeExit', 0);
await sleep(20);

assert.ok(true, 'nested success');

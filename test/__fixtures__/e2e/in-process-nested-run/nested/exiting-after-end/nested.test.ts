import process from 'node:process';
import { assert } from '../../../../../../src/modules/index.js';

assert.ok(true, 'nested success');
setTimeout(() => process.exit(0), 100);

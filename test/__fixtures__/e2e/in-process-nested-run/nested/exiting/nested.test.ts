import process from 'node:process';
import { assert } from '../../../../../../src/modules/index.js';

assert.ok(true, 'nested success');
process.exit();

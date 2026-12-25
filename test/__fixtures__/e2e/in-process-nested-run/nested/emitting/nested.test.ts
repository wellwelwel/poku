import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { setImmediate } from 'node:timers/promises';
import { assert, sleep } from '../../../../../../src/modules/index.js';

for (let emission = 0; emission < 5; emission++) {
  process.emit('beforeExit', 0);
  await sleep(1);
  process.emit('beforeExit', 0);
  await setImmediate();
  process.emit('beforeExit', 0);
  await readFile('package.json');
}

assert.ok(true, 'nested success');

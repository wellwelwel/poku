import process from 'node:process';
import { test } from '../../../../src/modules/helpers/test.js';
import { sleep } from '../../../../src/modules/helpers/wait-for.js';

await test('in-process beforeExit', async () => {
  for (let emission = 0; emission < 200; emission++)
    process.emit('beforeExit', 0);

  await sleep(10);
  process.emit('beforeExit', 0);
});

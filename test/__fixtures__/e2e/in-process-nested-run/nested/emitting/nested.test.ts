import process from 'node:process';
import { setImmediate } from 'node:timers/promises';
import { assert, sleep } from '../../../../../../src/modules/index.js';

const lasting = (milliseconds: number) => {
  const end = Date.now() + milliseconds;

  return () => Date.now() < end;
};

const times = (total: number) => {
  let emissions = 0;

  return () => emissions++ < total;
};

const emitWhile = async (
  isPending: () => boolean,
  wait: () => Promise<unknown>
) => {
  while (isPending()) {
    process.emit('beforeExit', 0);
    await wait();
  }
};

const sleepWhileBlocked = () => {
  const isBlocked = lasting(25);
  const pause = sleep(22);

  while (isBlocked());

  return pause;
};

await emitWhile(lasting(100), () => setImmediate());
await emitWhile(times(8), () => sleep(40));
await emitWhile(times(9), sleepWhileBlocked);

for (let pause = 1; pause <= 6; pause++)
  await emitWhile(times(9), async () => {
    await sleep(pause);
    await setImmediate();
  });

assert.ok(true, 'nested success');

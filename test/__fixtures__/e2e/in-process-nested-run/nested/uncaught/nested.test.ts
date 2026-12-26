import { it, sleep } from '../../../../../../src/modules/index.js';

await it('nested test', async () => {
  setTimeout(() => {
    throw new Error('nested exception');
  });
  await sleep(20);

  Promise.reject(new Error('nested rejection'));
  await sleep(20);
});

import { it } from '../../../../src/modules/helpers/it.js';
import { sleep } from '../../../../src/modules/helpers/wait-for.js';

it('late test', async () => {
  await sleep(100);
  setTimeout(() => {
    throw new Error('late exception');
  });
  await sleep(20);
});

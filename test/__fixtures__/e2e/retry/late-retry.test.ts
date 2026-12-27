import { retry, sleep } from '../../../../src/modules/index.js';

retry(1, () => sleep(50));

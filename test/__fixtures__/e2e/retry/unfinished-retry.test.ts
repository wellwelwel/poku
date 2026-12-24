import { retry } from '../../../../src/modules/index.js';

retry(2, () => new Promise(() => {}));

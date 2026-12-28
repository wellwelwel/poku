import { it } from '../../../../src/modules/helpers/it.js';

await it('hanging test', () => new Promise(() => {}));

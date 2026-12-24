import { describe, it } from '../../../../src/modules/index.js';

export const insideTest = (callback: () => unknown) =>
  describe('enclosing suite', () =>
    it('enclosing test', async () => {
      await callback();
    }));

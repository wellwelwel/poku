import { assert } from '../../../../src/modules/index.js';
import { lateWork } from './late-work.js';

lateWork.once('start', () => {
  assert.ok(true, 'late assertion');
});

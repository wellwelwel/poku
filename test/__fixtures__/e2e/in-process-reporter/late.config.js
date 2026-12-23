import { lateWork } from './late-work.js';
import { withoutAssertionHooks } from './reporters.js';

export default {
  reporter: withoutAssertionHooks,
  afterEach: () => lateWork.emit('start'),
};

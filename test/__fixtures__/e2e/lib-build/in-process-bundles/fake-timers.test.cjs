const timers = require('node:timers');
const { beforeEach, it } = require('../../../../../lib/modules/index.cjs');

process.nextTick = () => {};
timers.setImmediate = () => {};

beforeEach(() => {
  throw new Error('hook failure');
});

it('test that fakes the timers', () => {});

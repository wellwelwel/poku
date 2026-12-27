const timers = require('node:timers');
const { it, retry } = require('../../../../../lib/modules/index.cjs');

process.nextTick = () => {};
timers.setImmediate = () => {};

retry(1, () => it('test that fakes the timers', () => {}));

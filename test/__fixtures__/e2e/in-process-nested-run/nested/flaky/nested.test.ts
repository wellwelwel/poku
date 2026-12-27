import { env } from 'node:process';
import { assert, describe } from '../../../../../../src/modules/index.js';

const { FLAKY_RUN = 'first' } = env;

env.FLAKY_RUN = 'later';

describe('flaky suite', () => {
  assert.strictEqual(FLAKY_RUN, 'later', 'flaky run');
});

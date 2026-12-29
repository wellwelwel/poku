import { AssertionError, strict as nodeAssert } from 'node:assert';
import {
  assert,
  beforeEach,
  describe,
  it,
  retry,
} from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import { leaveUncaught, leaveUnhandled } from '../failures.js';

const failIn = (origin: string) => () => nodeAssert.fail(`reason of ${origin}`);

it('test', failIn('a test'));

it('test', () => {
  throw Object.freeze(
    new AssertionError({ message: 'reason of a frozen error' })
  );
});

describe('suite', failIn('a suite'));

await describe('suite', () => retry(2, failIn('an exhausted retry')));

await it('test', () => leaveUnhandled(failIn('an unhandled rejection')));

await describe('suite', () => leaveUncaught(failIn('an uncaught exception')));

await describe('suite', () =>
  leaveUncaught(() => assert.fail('reason of an uncaught Poku assertion')));

await captureAssertions(() => it('test', failIn('a discarded capture')));

const captured = await captureAssertions(() =>
  it('test', failIn('a reported capture'))
);

captured.report();

const outcome = await captureAssertions(() =>
  assert.fail('reason of an outcome thrown without its report')
);

it('test', () => {
  if (outcome.status === 'failed') throw outcome.error;
});

await captureAssertions(() =>
  leaveUncaught(() =>
    assert.fail('reason of an uncaught error in a discarded capture')
  )
);

describe('suite', () => {
  beforeEach(failIn('a hook'));

  return it('test', () => {});
});

nodeAssert.fail('reason of the top level');

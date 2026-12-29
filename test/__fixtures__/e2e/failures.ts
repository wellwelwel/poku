import { strict as nodeAssert } from 'node:assert';
import { once } from 'node:events';
import process from 'node:process';
import { assert, describe } from '../../../src/modules/index.js';

export const leaveUncaught = async (fail: () => void) => {
  const uncaughtError = once(process, 'uncaughtException');

  setTimeout(fail);
  await uncaughtError;
};

export const leaveUnhandled = async (fail: () => void) => {
  const unhandledRejection = once(process, 'unhandledRejection');

  Promise.resolve().then(fail);
  await unhandledRejection;
};

export const failAssertion = () => {
  assert.strictEqual(1, 2, 'failed assertion');
};

export const failNodeAssertion = () => {
  nodeAssert.strictEqual(1, 2);
};

export const throwNativeError = () => {
  throw new Error('native failure');
};

export const failSuite = () => {
  describe('suite', failAssertion);
};

export const leaveUncaughtError = () => leaveUncaught(throwNativeError);

export const leaveUncaughtAssertion = () => leaveUncaught(failAssertion);

export const leaveUnhandledRejection = () => leaveUnhandled(throwNativeError);

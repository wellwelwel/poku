import { strict as nodeAssert } from 'node:assert';
import { once } from 'node:events';
import process from 'node:process';
import { assert, describe } from '../../../../src/modules/index.js';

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

export const leaveUncaughtError = async () => {
  const uncaughtError = once(process, 'uncaughtException');

  setTimeout(throwNativeError);
  await uncaughtError;
};

export const leaveUnhandledRejection = async () => {
  const unhandledRejection = once(process, 'unhandledRejection');

  Promise.reject(new Error('native failure'));
  await unhandledRejection;
};

import type { AsyncLocalStorage } from 'node:async_hooks';
import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import { getSharedState } from './shared-state.js';

export const assertionCapture = getSharedState<{
  storage: AsyncLocalStorage<AssertionCaptureState | undefined> | undefined;
}>('assertionCapture.v2', {
  storage: undefined,
});

export const peekOriginCapture = (): AssertionCaptureState | undefined =>
  assertionCapture.storage?.getStore();

export const peekAssertionCapture = (): AssertionCaptureState | undefined => {
  let capture = peekOriginCapture();

  while (capture?.closed) capture = capture.parent;

  return capture;
};

export const outsideCaptures = <Value>(callback: () => Value): Value =>
  assertionCapture.storage
    ? assertionCapture.storage.run(undefined, callback)
    : callback();

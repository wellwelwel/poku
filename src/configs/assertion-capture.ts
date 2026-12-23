import type { AsyncLocalStorage } from 'node:async_hooks';
import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import { indentation } from './indentation.js';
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

export const deferToCapture = (
  capture: AssertionCaptureState,
  report: () => void
): void => {
  const { describeDepth, itDepth } = indentation;

  capture.reports.push(() => {
    const replayDescribeDepth = indentation.describeDepth;
    const replayItDepth = indentation.itDepth;

    indentation.describeDepth = describeDepth;
    indentation.itDepth = itDepth;

    try {
      report();
    } finally {
      indentation.describeDepth = replayDescribeDepth;
      indentation.itDepth = replayItDepth;
    }
  });
};

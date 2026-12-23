import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import process from 'node:process';
import {
  assertionCapture,
  peekOriginCapture,
} from '../configs/assertion-capture.js';
import { errorHoist } from '../configs/error-hoist.js';
import { failCurrentRetry, peekRetryContext } from '../configs/retry.js';

const markCaptures = (
  mark: (capture: AssertionCaptureState) => void
): boolean => {
  let capture = peekOriginCapture();

  while (capture) {
    mark(capture);

    if (!capture.closed) return true;

    capture = capture.parent;
  }

  return false;
};

export const failCurrentScope = (error: unknown): void => {
  if (failCurrentRetry()) return;

  const isCaptured =
    assertionCapture.storage &&
    markCaptures((capture) => {
      capture.errorHoist.failures++;
      capture.error = error;
    });

  if (!isCaptured) process.exitCode = 1;
};

export const failReportingScope = (error: unknown): void => {
  const retryContext = peekRetryContext();

  if (retryContext) retryContext.failures++;

  failCurrentScope(error);
};

export const hoistError = (): void => {
  const isCaptured = markCaptures((capture) => {
    capture.errorHoist.failed = true;
  });

  if (!isCaptured) errorHoist.failed = true;
};

export const hoistToReportingScope = (): void => {
  const retryContext = peekRetryContext();

  if (!retryContext) {
    hoistError();

    return;
  }

  if (!errorHoist.failed) retryContext.hoisted = true;
  errorHoist.failed = true;
};

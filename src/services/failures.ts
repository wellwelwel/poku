import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import type { ErrorHoist } from '../@types/error-hoist.js';
import process from 'node:process';
import {
  assertionCapture,
  peekAssertionCapture,
  peekOriginCapture,
} from '../configs/assertion-capture.js';
import { errorHoist } from '../configs/error-hoist.js';
import {
  failCurrentRetry,
  keepRetryFailure,
  peekRetryAttempt,
} from '../configs/retry.js';

const markCaptures = (
  origin: AssertionCaptureState | undefined,
  mark: (capture: AssertionCaptureState) => void
): boolean => {
  let capture = origin;

  while (capture) {
    mark(capture);

    if (!capture.closed) return true;

    capture = capture.parent;
  }

  return false;
};

const failCaptures = (
  origin: AssertionCaptureState | undefined,
  error: unknown
): boolean =>
  markCaptures(origin, (capture) => {
    capture.failures++;
    capture.error = error;
  });

const hoistTo = (hoist: ErrorHoist): void => {
  hoist.failed = true;
};

const hoistError = (): void => {
  if (!markCaptures(peekOriginCapture(), hoistTo)) hoistTo(errorHoist);
};

export const failCurrentScope = (error: unknown): void => {
  if (failCurrentRetry()) return;

  const isCaptured =
    assertionCapture.storage && failCaptures(peekOriginCapture(), error);

  if (!isCaptured) process.exitCode = 1;
};

export const failSuiteFromUncaughtError = (
  suiteHoist: ErrorHoist | AssertionCaptureState,
  error: unknown
): void => {
  hoistTo(suiteHoist);
  process.exitCode = 1;

  if ('parent' in suiteHoist) failCaptures(suiteHoist, error);
};

export const failReportingScope = (error: unknown): void => {
  const retryAttempt = peekRetryAttempt();

  if (retryAttempt) retryAttempt.failures++;

  failCurrentScope(error);
};

export const hoistToReportingScope = (): void => {
  const retryAttempt = peekRetryAttempt();

  if (retryAttempt) retryAttempt.hoisted = true;
  else hoistError();
};

export const failUntilRecovered = (error: unknown): void => {
  if (keepRetryFailure() || peekAssertionCapture()) failReportingScope(error);
  else process.exitCode = 1;
};

export const failSuite = (error: unknown): void => {
  hoistToReportingScope();
  failUntilRecovered(error);
};

export const failRun = (): void => {
  if (keepRetryFailure()) failReportingScope(undefined);
  else if (!failCurrentRetry()) process.exitCode = 1;
};

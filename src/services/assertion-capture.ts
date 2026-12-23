import type {
  AssertionCaptureContext,
  AssertionCaptureOutcome,
  AssertionCaptureResult,
  AssertionCaptureState,
} from '../@types/assertion-capture.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { AssertionError } from 'node:assert';
import { AsyncLocalStorage } from 'node:async_hooks';
import process from 'node:process';
import {
  assertionCapture,
  deferToCapture,
  peekAssertionCapture,
  peekOriginCapture,
} from '../configs/assertion-capture.js';
import { errorHoist, GLOBAL, initialReporter } from '../configs/poku.js';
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

  const isCaptured = markCaptures((capture) => {
    capture.failures++;
    capture.error = error;
  });

  if (!isCaptured) process.exitCode = 1;
};

export const hoistError = (): void => {
  const isCaptured = markCaptures((capture) => {
    capture.errorHoist.failed = true;
  });

  if (!isCaptured) errorHoist.failed = true;
};

const hoistToCurrentScope = (): void => {
  const retryContext = peekRetryContext();

  if (!retryContext) {
    hoistError();

    return;
  }

  if (!errorHoist.failed) retryContext.hoisted = true;
  errorHoist.failed = true;
};

const holdBack = (report: () => void): void => {
  const capture = peekAssertionCapture();

  if (capture) deferToCapture(capture, () => holdBack(report));
  else report();
};

export const reportNativeError = (error: unknown): void => {
  if (error instanceof AssertionError) return;

  holdBack(() => console.error(error));
};

const heldBackReporter = (reporter: ReturnType<ReporterPlugin>) =>
  new Proxy(
    { ...initialReporter },
    {
      get:
        (_, event) =>
        (...eventArguments: unknown[]) =>
          holdBack(() =>
            Reflect.apply(
              Reflect.get(reporter, event),
              reporter,
              eventArguments
            )
          ),
    }
  );

export const holdBackInsideCaptures = (
  reporter: ReturnType<ReporterPlugin>
): ReturnType<ReporterPlugin> =>
  peekAssertionCapture() ? heldBackReporter(reporter) : reporter;

const holdBackGlobalReporter = () => {
  let { reporter } = GLOBAL;

  Object.defineProperty(GLOBAL, 'reporter', {
    configurable: true,
    enumerable: true,
    get: () => holdBackInsideCaptures(reporter),
    set: (value: ReturnType<ReporterPlugin>) => {
      reporter = value;
    },
  });
};

export const captureAssertions = async <Value>(
  callback: (context: AssertionCaptureContext) => Value | Promise<Value>
): Promise<AssertionCaptureResult<Value>> => {
  if (!assertionCapture.storage) {
    assertionCapture.storage = new AsyncLocalStorage();
    holdBackGlobalReporter();
  }

  const { storage } = assertionCapture;
  const capture: AssertionCaptureState = {
    parent: peekOriginCapture(),
    closed: false,
    failures: 0,
    error: undefined,
    errorHoist: { depth: 0, failed: false },
    reports: [],
  };

  const bind: AssertionCaptureContext['bind'] = (boundCallback) =>
    function (...callbackArguments) {
      return storage.run(capture, () =>
        boundCallback.apply(this, callbackArguments)
      );
    };

  let outcome: AssertionCaptureOutcome<Value>;

  try {
    outcome = {
      status: 'passed',
      value: await storage.run(capture, () => callback({ bind })),
    };
  } catch (error) {
    outcome = { status: 'failed', error };
  } finally {
    capture.closed = true;
  }

  if (capture.failures > 0 && outcome.status === 'passed')
    outcome = { status: 'failed', error: capture.error };

  const { failures, reports } = capture;
  const hoisted = capture.errorHoist.failed;
  let reported = false;

  capture.reports = [];
  capture.error = undefined;

  return {
    ...outcome,
    report: () => {
      if (reported) return;

      reported = true;

      if (outcome.status === 'failed' && failures > 0)
        failCurrentScope(outcome.error);
      if (hoisted) hoistToCurrentScope();

      for (const report of reports) report();
    },
  };
};

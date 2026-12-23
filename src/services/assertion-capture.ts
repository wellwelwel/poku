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
} from '../configs/assertion-capture.js';
import { GLOBAL, initialReporter, peekErrorHoist } from '../configs/poku.js';
import { failCurrentRetry, peekRetryContext } from '../configs/retry.js';

export const failCurrentScope = (error: unknown): void => {
  const capture = peekAssertionCapture();

  if (capture) {
    capture.failures++;
    capture.error = error;
    return;
  }

  if (!failCurrentRetry()) process.exitCode = 1;
};

const hoistToCurrentScope = (): void => {
  const errorHoist = peekErrorHoist();
  const retryContext = peekRetryContext();

  if (retryContext && !errorHoist.failed) retryContext.hoisted = true;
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
    parent: peekAssertionCapture(),
    closed: false,
    failures: 0,
    error: undefined,
    errorHoist: { depth: peekErrorHoist().depth, failed: false },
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

  const { reports } = capture;
  let reported = false;

  capture.reports = [];
  capture.error = undefined;

  return {
    ...outcome,
    report: () => {
      if (reported) return;

      reported = true;

      if (outcome.status === 'failed' && capture.failures > 0)
        failCurrentScope(outcome.error);
      if (capture.errorHoist.failed) hoistToCurrentScope();

      for (const report of reports) report();
    },
  };
};

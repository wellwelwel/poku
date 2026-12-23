import type {
  AssertionCaptureContext,
  AssertionCaptureOutcome,
  AssertionCaptureResult,
  AssertionCaptureState,
} from '../@types/assertion-capture.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  assertionCapture,
  peekOriginCapture,
} from '../configs/assertion-capture.js';
import { createErrorHoist } from '../configs/error-hoist.js';
import { failReportingScope, hoistToReportingScope } from './failures.js';
import { holdBackGlobalReporter } from './hold-back.js';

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
    error: undefined,
    errorHoist: createErrorHoist(),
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
  }

  capture.closed = true;

  const { reports } = capture;
  const { failures, failed: hoisted } = capture.errorHoist;
  let reported = false;

  if (failures > 0 && outcome.status === 'passed')
    outcome = { status: 'failed', error: capture.error };

  capture.reports = [];
  capture.error = undefined;

  return {
    ...outcome,
    report: () => {
      if (reported) return;

      reported = true;

      if (outcome.status === 'failed' && failures > 0)
        failReportingScope(outcome.error);
      if (hoisted) hoistToReportingScope();

      for (const report of reports) report();
    },
  };
};

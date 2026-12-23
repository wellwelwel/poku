import type { ProcessAssertionOptions } from '../@types/assert.js';
import { AssertionError } from 'node:assert';
import process from 'node:process';
import {
  deferToCapture,
  peekAssertionCapture,
} from '../configs/assertion-capture.js';
import { initialReporter, inProcessReporters } from '../configs/poku.js';
import { peekRetryContext } from '../configs/retry.js';
import { holdBackInsideCaptures } from './assertion-capture.js';

const assertProcessor = () => {
  const reporter =
    inProcessReporters[inProcessReporters.length - 1] ?? initialReporter;

  const reporterFor = (event: 'onAssertionSuccess' | 'onAssertionFailure') => {
    const activeReporter =
      inProcessReporters.length > 0
        ? inProcessReporters[inProcessReporters.length - 1]
        : reporter;

    return activeReporter[event] ? activeReporter : initialReporter;
  };

  const handleSuccess = ({ message }: ProcessAssertionOptions) => {
    if (typeof message !== 'string') return;

    holdBackInsideCaptures(
      reporterFor('onAssertionSuccess')
    ).onAssertionSuccess({ message });
  };

  const recordError = (
    error: unknown,
    options: ProcessAssertionOptions,
    failureReporter = reporterFor('onAssertionFailure')
  ): void => {
    const capture = peekAssertionCapture();
    if (capture) {
      capture.failed = true;
      capture.error = error;
      deferToCapture(capture, () =>
        recordError(error, options, failureReporter)
      );
      return;
    }

    const ctx = peekRetryContext();
    if (ctx) ctx.failed = true;
    else process.exitCode = 1;

    if (error instanceof AssertionError)
      failureReporter.onAssertionFailure({ assertOptions: options, error });
  };

  const handleError = (
    error: unknown,
    options: ProcessAssertionOptions
  ): never => {
    recordError(error, options);
    throw error;
  };

  const processAssert = (cb: () => void, options: ProcessAssertionOptions) => {
    try {
      cb();
      handleSuccess(options);
    } catch (error) {
      handleError(error, options);
    }
  };

  const processAsyncAssert = async (
    cb: () => Promise<void>,
    options: ProcessAssertionOptions
  ) => {
    try {
      await cb();
      handleSuccess(options);
    } catch (error) {
      handleError(error, options);
    }
  };

  return { processAssert, processAsyncAssert };
};

export const { processAssert, processAsyncAssert } = assertProcessor();

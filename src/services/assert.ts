import type { ProcessAssertionOptions } from '../@types/assert.js';
import { AssertionError } from 'node:assert';
import { initialReporter, inProcessReporters } from '../configs/poku.js';
import {
  failCurrentScope,
  holdBackInsideCaptures,
} from './assertion-capture.js';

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

  const handleError = (
    error: unknown,
    options: ProcessAssertionOptions
  ): never => {
    failCurrentScope(error);

    if (error instanceof AssertionError)
      holdBackInsideCaptures(
        reporterFor('onAssertionFailure')
      ).onAssertionFailure({ assertOptions: options, error });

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

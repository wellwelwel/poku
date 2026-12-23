import type { ProcessAssertionOptions } from '../@types/assert.js';
import { AssertionError } from 'node:assert';
import { initialReporter, inProcessReporters } from '../configs/poku.js';
import {
  failCurrentScope,
  holdBackInsideCaptures,
} from './assertion-capture.js';

const inProcessReporterOr = (fallback: typeof initialReporter) =>
  inProcessReporters.length > 0
    ? inProcessReporters[inProcessReporters.length - 1]
    : fallback;

const assertProcessor = () => {
  const loadTimeReporter = inProcessReporterOr(initialReporter);

  const reporterFor = (event: 'onAssertionSuccess' | 'onAssertionFailure') => {
    const reporter = inProcessReporterOr(loadTimeReporter);

    return holdBackInsideCaptures(reporter[event] ? reporter : initialReporter);
  };

  const handleSuccess = ({ message }: ProcessAssertionOptions) => {
    if (typeof message !== 'string') return;

    reporterFor('onAssertionSuccess').onAssertionSuccess({ message });
  };

  const handleError = (
    error: unknown,
    options: ProcessAssertionOptions
  ): never => {
    failCurrentScope(error);

    if (error instanceof AssertionError)
      reporterFor('onAssertionFailure').onAssertionFailure({
        assertOptions: options,
        error,
      });

    throw error;
  };

  const processAssert = (
    callback: () => void,
    options: ProcessAssertionOptions
  ) => {
    try {
      callback();
      handleSuccess(options);
    } catch (error) {
      handleError(error, options);
    }
  };

  const processAsyncAssert = async (
    callback: () => Promise<void>,
    options: ProcessAssertionOptions
  ) => {
    try {
      await callback();
      handleSuccess(options);
    } catch (error) {
      handleError(error, options);
    }
  };

  return { processAssert, processAsyncAssert };
};

export const { processAssert, processAsyncAssert } = assertProcessor();

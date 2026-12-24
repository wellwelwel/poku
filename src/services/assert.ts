import type { ProcessAssertionOptions } from '../@types/assert.js';
import { AssertionError } from 'node:assert';
import { initialReporter, inProcessReporters } from '../configs/poku.js';
import { failClosestRetry } from '../configs/retry.js';
import { failCurrentScope } from './failures.js';
import { holdBackInsideCaptures } from './hold-back.js';

const inProcessReporterOr = (fallback: typeof initialReporter) =>
  inProcessReporters.length > 0
    ? inProcessReporters[inProcessReporters.length - 1]
    : fallback;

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
  if (!failClosestRetry()) failCurrentScope(error);

  if (error instanceof AssertionError)
    reporterFor('onAssertionFailure').onAssertionFailure({
      assertOptions: options,
      error,
    });

  throw error;
};

export const processAssert = (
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

export const processAsyncAssert = async (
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

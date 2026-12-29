import type { ProcessAssertionOptions } from '../@types/assert.js';
import { AssertionError } from 'node:assert';
import { peekInProcessFile } from '../configs/in-process-file.js';
import { initialReporter } from '../configs/poku.js';
import { markAsReported } from '../configs/reported-assertions.js';
import { failLatestRetry } from '../configs/retry.js';
import { failCurrentScope } from './failures.js';
import { holdBack, holdBackInsideCaptures } from './hold-back.js';

const inProcessReporterOr = (fallback: typeof initialReporter) =>
  peekInProcessFile()?.reporter ?? fallback;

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
  if (!failLatestRetry()) failCurrentScope(error);

  if (error instanceof AssertionError) {
    holdBack(() => markAsReported(error));
    reporterFor('onAssertionFailure').onAssertionFailure({
      assertOptions: options,
      error,
    });
  }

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

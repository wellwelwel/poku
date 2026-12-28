import type { Describe, DescribeOptions } from '../../@types/describe.js';
import type { TestCb } from '../../@types/poku.js';
import process from 'node:process';
import { peekErrorHoist } from '../../configs/error-hoist.js';
import {
  inProcessFiles,
  peekInProcessFile,
  trackBlock,
} from '../../configs/in-process-file.js';
import { indentation } from '../../configs/indentation.js';
import { GLOBAL } from '../../configs/poku.js';
import {
  failCurrentRetry,
  peekFailureCounter,
  retries,
} from '../../configs/retry.js';
import { checkNoOnly } from '../../parsers/callback.js';
import { hasOnly } from '../../parsers/get-arg.js';
import { getCallback, getTitle } from '../../parsers/get-test-args.js';
import { hrtimeToMs } from '../../parsers/time.js';
import {
  failSuite,
  failSuiteFromUncaughtError,
} from '../../services/failures.js';
import { reportNativeError } from '../../services/hold-back.js';
import { createScopedRunner } from '../../services/retry.js';
import {
  addUncaughtErrorListener,
  removeUncaughtErrorListener,
} from '../../services/uncaught-errors.js';
import { createOnlyDescribe, skip, todo } from './modifiers.js';

const getOptions = (input: unknown): DescribeOptions | undefined =>
  !input || typeof input !== 'object' ? undefined : input;

const describeBase = async (
  titleOrCallback: string | TestCb,
  callbackOrOptions?: TestCb | DescribeOptions
) => {
  const { reporter } = GLOBAL;
  const title = getTitle(titleOrCallback);
  const hasTitle = typeof title === 'string';
  const callback = getCallback(hasTitle ? callbackOrOptions : titleOrCallback);

  if (!callback) {
    if (hasTitle)
      reporter.onDescribeAsTitle(title, getOptions(callbackOrOptions));

    return;
  }

  if (hasTitle) {
    reporter.onDescribeStart({ title });
    indentation.describeDepth++;
  }

  const scopeHoist = peekErrorHoist();
  const failureScope = (retries.tracker && peekFailureCounter()) ?? scopeHoist;
  const initialFailures = failureScope.failures;
  const initialExitCode = process.exitCode ?? 0;

  let success = true;
  let end: [number, number];

  const onUncaughtError = (error: unknown): void => {
    if (peekInProcessFile()?.restoreOuterListener(onUncaughtError)) return;

    success = false;
    failSuiteFromUncaughtError(scopeHoist, error);
    reportNativeError(error);
  };

  scopeHoist.depth++;
  addUncaughtErrorListener(onUncaughtError);

  const start = process.hrtime();

  try {
    const result = callback();

    if (result instanceof Promise) await result;
  } catch (error) {
    success = false;
    failSuite(error);
    reportNativeError(error);
  } finally {
    end = process.hrtime(start);

    removeUncaughtErrorListener(onUncaughtError);
    scopeHoist.depth--;

    if ((process.exitCode ?? 0) !== initialExitCode) success = false;
    if (failureScope.failures !== initialFailures) success = false;
    if (!success) failCurrentRetry();
  }

  if (!title) return;

  const duration = hrtimeToMs(end);

  indentation.describeDepth--;
  reporter.onDescribeEnd({ title, duration, success });

  GLOBAL.runAsOnly = false;
};

const runScopedSuite = createScopedRunner(describeBase);

const selectSuiteRunner = () =>
  retries.tracker ? runScopedSuite : describeBase;

const describeCore: Describe = async (
  titleOrCallback: string | TestCb,
  callbackOrOptions?: TestCb | DescribeOptions
) => {
  if (
    hasOnly &&
    checkNoOnly(
      typeof titleOrCallback === 'function'
        ? titleOrCallback
        : callbackOrOptions
    )
  )
    return;

  const run = retries.tracker ? runScopedSuite : describeBase;
  const block = run(titleOrCallback, callbackOrOptions);

  return inProcessFiles.length > 0 ? trackBlock(block) : block;
};

export const describe = Object.assign(describeCore, {
  todo,
  skip,
  only: createOnlyDescribe(selectSuiteRunner),
});

import type { Describe, DescribeOptions } from '../../@types/describe.js';
import type { TestCb } from '../../@types/poku.js';
import process from 'node:process';
import { peekAssertionCapture } from '../../configs/assertion-capture.js';
import { peekErrorHoist } from '../../configs/error-hoist.js';
import { indentation } from '../../configs/indentation.js';
import { GLOBAL } from '../../configs/poku.js';
import { failCurrentRetry, peekRetryContext } from '../../configs/retry.js';
import { checkNoOnly } from '../../parsers/callback.js';
import { hasOnly } from '../../parsers/get-arg.js';
import { getCallback, getTitle } from '../../parsers/get-test-args.js';
import { hrtimeToMs } from '../../parsers/time.js';
import { failCurrentScope, hoistError } from '../../services/failures.js';
import { reportNativeError } from '../../services/hold-back.js';
import {
  addUncaughtErrorListener,
  removeUncaughtErrorListener,
} from '../../services/uncaught-errors.js';
import { createOnlyDescribe, skip, todo } from './modifiers.js';

const getOptions = (input: unknown): DescribeOptions | undefined =>
  !input || typeof input !== 'object' ? undefined : input;

export const describeBase = async (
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
  const failureScope = peekRetryContext() ?? scopeHoist;
  const initialFailures = failureScope.failures;
  const initialExitCode = process.exitCode;

  let success = true;
  let end: [number, number];

  const onError = (error: unknown): void => {
    success = false;
    scopeHoist.failed = true;
    hoistError();

    if (peekAssertionCapture()) failCurrentScope(error);
    else process.exitCode = 1;

    reportNativeError(error);
  };

  scopeHoist.depth++;
  addUncaughtErrorListener(onError);

  const start = process.hrtime();

  try {
    const result = callback();

    if (result instanceof Promise) await result;
  } catch (error) {
    onError(error);
  } finally {
    end = process.hrtime(start);

    removeUncaughtErrorListener(onError);
    scopeHoist.depth--;

    if (process.exitCode !== initialExitCode) success = false;
    if (failureScope.failures !== initialFailures) success = false;
    if (!success) failCurrentRetry();
  }

  if (!title) return;

  const duration = hrtimeToMs(end);

  indentation.describeDepth--;
  reporter.onDescribeEnd({ title, duration, success });

  GLOBAL.runAsOnly = false;
};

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

  return describeBase(titleOrCallback, callbackOrOptions);
};

export const describe = Object.assign(describeCore, {
  todo,
  skip,
  only: createOnlyDescribe(describeBase),
});

import type { Describe, DescribeOptions } from '../../@types/describe.js';
import { AssertionError } from 'node:assert';
import process from 'node:process';
import { peekAssertionCapture } from '../../configs/assertion-capture.js';
import { indentation } from '../../configs/indentation.js';
import { GLOBAL, peekErrorHoist } from '../../configs/poku.js';
import { peekRetryContext } from '../../configs/retry.js';
import { checkOnly } from '../../parsers/callback.js';
import { hasOnly } from '../../parsers/get-arg.js';
import { getCallback, getTitle } from '../../parsers/get-test-args.js';
import { hrtimeToMs } from '../../parsers/time.js';
import {
  failCurrentScope,
  holdBack,
} from '../../services/assertion-capture.js';
import { createOnlyDescribe, skip, todo } from './modifiers.js';

const getOptions = (input: unknown): DescribeOptions | undefined =>
  !input || typeof input !== 'object' ? undefined : input;

export const describeBase = async (
  titleOrCb: string | (() => unknown | Promise<unknown>),
  callbackOrOptions?: (() => unknown | Promise<unknown>) | DescribeOptions
) => {
  const { reporter } = GLOBAL;
  const title = getTitle(titleOrCb);
  const hasTitle = typeof title === 'string';
  const cb = hasTitle ? getCallback(callbackOrOptions) : getCallback(titleOrCb);
  const hasCB = typeof cb === 'function';
  const options = hasCB ? undefined : getOptions(callbackOrOptions);

  let success = true;
  let start: [number, number];
  let end: [number, number];

  if (hasTitle) {
    if (hasCB) {
      reporter.onDescribeStart({ title });
      indentation.describeDepth++;
    } else reporter.onDescribeAsTitle(title, options);
  }

  if (!hasCB) return;

  const scopeHoist = peekErrorHoist();
  const enclosingCapture = peekAssertionCapture();
  const initialFailures = enclosingCapture?.failures;
  const initialExitCode = process.exitCode;

  const onError = (error: unknown): void => {
    success = false;
    scopeHoist.failed = true;
    peekErrorHoist().failed = true;

    if (peekAssertionCapture()) failCurrentScope(error);
    else process.exitCode = 1;

    if (!(error instanceof AssertionError))
      holdBack(() => console.error(error));
  };

  scopeHoist.depth++;
  process.once('uncaughtException', onError);
  process.once('unhandledRejection', onError);

  start = process.hrtime();

  try {
    const resultCb = cb!();
    if (resultCb instanceof Promise) await resultCb;
  } catch (error) {
    onError(error);
  } finally {
    end = process.hrtime(start);

    process.removeListener('uncaughtException', onError);
    process.removeListener('unhandledRejection', onError);
    scopeHoist.depth--;

    if (process.exitCode !== initialExitCode) success = false;
    if (enclosingCapture?.failures !== initialFailures) success = false;

    if (!success) {
      const ctx = peekRetryContext();
      if (ctx) ctx.failed = true;
    }
  }

  if (!title) return;

  const duration = hrtimeToMs(end);

  indentation.describeDepth--;
  reporter.onDescribeEnd({ title, duration, success });

  GLOBAL.runAsOnly = false;
};

const describeCore = (async (
  messageOrCb: string | (() => unknown | Promise<unknown>),
  cbOrOptions?: (() => unknown | Promise<unknown>) | DescribeOptions
) => {
  if (typeof messageOrCb === 'string' && typeof cbOrOptions !== 'function')
    return describeBase(messageOrCb, cbOrOptions);

  if (hasOnly) {
    const hasItOnly = checkOnly(
      typeof messageOrCb === 'function' ? messageOrCb : cbOrOptions
    );

    if (!hasItOnly) return;
  }

  if (typeof messageOrCb === 'string' && typeof cbOrOptions === 'function')
    return describeBase(messageOrCb, cbOrOptions);

  if (typeof messageOrCb === 'function') return describeBase(messageOrCb);
}) as Describe;

export const describe = Object.assign(describeCore, {
  todo,
  skip,
  only: createOnlyDescribe(describeBase),
});

import process, { env } from 'node:process';
import { outsideCaptures } from '../configs/assertion-capture.js';
import { createEachHook, each } from '../configs/each.js';
import { errorHoist } from '../configs/error-hoist.js';
import { GLOBAL, timespan } from '../configs/poku.js';
import { reported } from '../configs/reported-assertions.js';
import { createResults, errors, results } from '../configs/results.js';
import { retries } from '../configs/retry.js';
import { uncaughtErrors } from '../configs/uncaught-errors.js';

const unsetExitCode = GLOBAL.runtime === 'bun' ? 0 : undefined;

export const isolateFileState = (): (() => void) => {
  const { exitCode, stdout, stderr } = process;
  const { write: stdoutWrite } = stdout;
  const { write: stderrWrite } = stderr;
  const { failed } = errorHoist;
  const { before, after } = each;
  const { runAsOnly } = GLOBAL;
  const { tracker } = retries;
  const { assertions } = reported;
  const outerUncaughtErrors = { ...uncaughtErrors };

  process.exitCode = 0;
  GLOBAL.runAsOnly = false;
  retries.tracker = undefined;
  reported.assertions = undefined;
  each.before = createEachHook();
  each.after = createEachHook();

  return () => {
    process.exitCode = exitCode ?? unsetExitCode;
    stdout.write = stdoutWrite;
    stderr.write = stderrWrite;
    errorHoist.failed = failed;
    GLOBAL.runAsOnly = runAsOnly;
    retries.tracker = tracker;
    reported.assertions = assertions;
    each.before = before;
    each.after = after;
    Object.assign(uncaughtErrors, outerUncaughtErrors);
  };
};

export const isolateTotals = (): (() => void) => {
  const outerErrors = errors.splice(0);
  const outerResults = { ...results };
  const outerTimespan = { ...timespan };

  Object.assign(results, createResults());

  return () => {
    errors.splice(0, errors.length, ...outerErrors);
    Object.assign(results, outerResults);
    Object.assign(timespan, outerTimespan);
  };
};

export const isolateOptions = (): (() => void) => {
  const { configs } = GLOBAL;
  const { POKU_REPORTER = '' } = env;
  const reporter = outsideCaptures(() => GLOBAL.reporter);

  GLOBAL.configs = {
    ...configs,
    filter: undefined,
    exclude: undefined,
    failFast: undefined,
    noExit: undefined,
    plugins: undefined,
  };

  return () => {
    env.POKU_REPORTER = POKU_REPORTER;
    GLOBAL.configs = configs;
    GLOBAL.reporter = reporter;
  };
};

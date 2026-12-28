import type { Code } from '../../@types/code.js';
import { AssertionError } from 'node:assert';
import process from 'node:process';
import { GLOBAL } from '../../configs/poku.js';
import { results } from '../../configs/results.js';
import { recordUncaughtError } from '../../configs/uncaught-errors.js';
import { getRuntime } from '../../parsers/get-runtime.js';
import { runTotals } from '../../services/run-totals.js';

export const reportExit = (code: Code, quiet?: boolean): void => {
  const isPoku = results.passed > 0 || results.failed > 0;

  if (!quiet && isPoku) GLOBAL.reporter.onExit(runTotals(code));
};

export const exit = (code: Code, quiet?: boolean) => {
  reportExit(code, quiet);

  process.exitCode = code === 0 ? 0 : 1;
};

process.on('unhandledRejection', (err) => {
  recordUncaughtError(err);

  if (!(err instanceof AssertionError))
    console.error('unhandledRejection', err);

  process.exitCode = 1;
});

const ignoreFailure = () => {};

const ignoreStderrFailures = () => {
  if (getRuntime() !== 'node') return;

  process.stderr.off?.('error', ignoreFailure);
  process.stderr.on?.('error', ignoreFailure);
};

process.on('uncaughtException', (err) => {
  recordUncaughtError(err);

  if (!(err instanceof AssertionError)) {
    ignoreStderrFailures();
    console.error('uncaughtException', err);
  }

  process.exitCode = 1;
});

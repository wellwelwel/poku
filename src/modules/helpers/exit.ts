import type { Code } from '../../@types/code.js';
import { AssertionError } from 'node:assert';
import process from 'node:process';
import { GLOBAL } from '../../configs/poku.js';
import { results } from '../../configs/results.js';
import { recordUncaughtError } from '../../configs/uncaught-errors.js';
import { getRuntime } from '../../parsers/get-runtime.js';
import { showAssertionReason } from '../../services/failure-reason.js';
import { runTotals } from '../../services/run-totals.js';

export const exit = (code: Code, quiet?: boolean) => {
  const isPoku = results.passed > 0 || results.failed > 0;

  if (!quiet && isPoku) GLOBAL.reporter.onExit(runTotals(code));

  process.exitCode = code === 0 ? 0 : 1;
};

process.on('unhandledRejection', (error) => {
  recordUncaughtError(error);

  if (error instanceof AssertionError) showAssertionReason(error);
  else console.error('unhandledRejection', error);

  process.exitCode = 1;
});

const ignoreFailure = () => {};

const ignoreStderrFailures = () => {
  if (getRuntime() !== 'node') return;

  process.stderr.off?.('error', ignoreFailure);
  process.stderr.on?.('error', ignoreFailure);
};

process.on('uncaughtException', (error) => {
  recordUncaughtError(error);

  if (error instanceof AssertionError) showAssertionReason(error);
  else {
    ignoreStderrFailures();
    console.error('uncaughtException', error);
  }

  process.exitCode = 1;
});

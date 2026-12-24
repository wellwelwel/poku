import type { Code } from '../../@types/code.js';
import { AssertionError } from 'node:assert';
import process from 'node:process';
import { GLOBAL } from '../../configs/poku.js';
import { results } from '../../configs/results.js';
import { recordUncaughtError } from '../../configs/uncaught-errors.js';
import { runTotals } from '../../services/run-totals.js';

export const exit = (code: Code, quiet?: boolean) => {
  const isPoku = results.passed > 0 || results.failed > 0;

  if (!quiet && isPoku) GLOBAL.reporter.onExit(runTotals(code));

  process.exitCode = code === 0 ? 0 : 1;
};

process.on('unhandledRejection', (err) => {
  recordUncaughtError(err);

  if (!(err instanceof AssertionError))
    console.error('unhandledRejection', err);

  process.exitCode = 1;
});

process.on('uncaughtException', (err) => {
  recordUncaughtError(err);

  if (!(err instanceof AssertionError)) console.error('uncaughtException', err);

  process.exitCode = 1;
});

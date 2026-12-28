import process from 'node:process';
import timers from 'node:timers';
import { inProcessFiles } from '../configs/in-process-file.js';
import { activeRuns, GLOBAL } from '../configs/poku.js';
import { retries } from '../configs/retry.js';
import { format } from './format.js';

const pendingMessage = format('● Pending: test file never ended').fail().bold();

const { setImmediate, setTimeout } = timers;

let isIdle = false;
let isWatching = false;
let hasNothingLeft = false;

const checkAnotherTurn = (): void => {
  setImmediate(() => {
    hasNothingLeft = true;

    setTimeout(() => {
      hasNothingLeft = false;
    }, 1).unref();
  });
};

const noteIdleProcess = (): void => {
  const lastFile = inProcessFiles[inProcessFiles.length - 1];

  if (lastFile?.nestedRuns === 0 && lastFile.onProcessIdle) {
    if (hasNothingLeft) lastFile.onProcessIdle();

    hasNothingLeft = false;
    checkAnotherTurn();
    return;
  }

  isIdle = true;

  setTimeout(() => {
    isIdle = false;
  }, 1).unref();
};

const isEmittedByHand = (): boolean =>
  '_exiting' in process && !process._exiting;

const hasFailedRetry = (): boolean => {
  if (!retries.tracker) return false;

  const { openScopes, pendingReruns } = retries.tracker;

  return (
    pendingReruns.size > 0 ||
    [...openScopes].some(({ attempt }) => attempt?.failed)
  );
};

const endActiveRuns = (): void => {
  if (activeRuns.count === 0 || isEmittedByHand()) return;

  const { exitCode } = process;
  const openFiles = [...inProcessFiles].reverse();
  const [lastFile] = openFiles;
  const isPending = isIdle && lastFile !== undefined;

  let outputChunks: string[] = [];
  let hasFailed = isPending || activeRuns.hasFailedRun || hasFailedRetry();

  for (const file of openFiles) {
    file.close();

    outputChunks = GLOBAL.configs.quiet
      ? []
      : [...file.outputChunks, ...outputChunks];
    hasFailed ||=
      file.hasFailedRun || Boolean(process.exitCode) || hasFailedRetry();
  }

  if (isPending && !GLOBAL.configs.quiet)
    outputChunks.push(`${pendingMessage} › ${lastFile.name}\n`);

  process.stdout.write(outputChunks.join(''));
  process.exitCode = exitCode || Number(hasFailed);
};

export const watchProcessEnd = (): void => {
  if (isWatching) return;

  isWatching = true;

  process.on('beforeExit', noteIdleProcess);
  process.on('exit', endActiveRuns);
};

import type { InProcessFile, RunOrigin } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/plugin.js';
import type { UncaughtErrorListener } from '../@types/uncaught-errors.js';
import process from 'node:process';
import timers from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { errorHoist } from '../configs/error-hoist.js';
import { inProcessFiles, noteFailedRun } from '../configs/in-process-file.js';
import { activeRuns } from '../configs/poku.js';
import { retries } from '../configs/retry.js';
import { watchProcessEnd } from './in-process-end.js';
import {
  isolateFileState,
  isolateOptions,
  isolateTotals,
} from './in-process-state.js';
import { removeUncaughtErrorListener } from './uncaught-errors.js';

const { setImmediate } = timers;
const callingFileReactionTime = 10;
const reactionSteps = 25;

const restoreOptions = (file: InProcessFile): void => {
  file.restoreOptions?.();
  file.restoreOptions = undefined;
};

const endBlock = (file: InProcessFile): void => {
  file.openBlocks--;
  file.onBlockEnd?.();
};

const closeNestedFiles = (file: InProcessFile): void => {
  const nestedFiles = inProcessFiles.filter(
    ({ origin }) => origin.callingFile === file
  );

  for (const nestedFile of nestedFiles) nestedFile.close();
};

function close(this: InProcessFile): void {
  const index = inProcessFiles.indexOf(this);

  if (index < 0) return;
  if (this.nestedRuns > 0) closeNestedFiles(this);

  const nextFile = inProcessFiles[index + 1];

  if (nextFile) nextFile.restoreFileState = this.restoreFileState;

  errorHoist.depth += this.origin.depth;
  inProcessFiles.splice(index, 1);

  this.restoreFileState();
  this.restoreTotals?.();
  restoreOptions(this);
}

function hold(this: InProcessFile): void {
  this.openBlocks++;

  setImmediate(endBlock, this);
}

function trackBlock(this: InProcessFile, block: Promise<void>): Promise<void> {
  this.openBlocks++;

  return block.then(
    () => endBlock(this),
    (error) => {
      setImmediate(endBlock, this);

      throw error;
    }
  );
}

function startNestedRun(this: InProcessFile): void {
  watchProcessEnd();

  this.restoreTotals ??= isolateTotals();
  this.restoreOptions ??= isolateOptions();
  this.nestedRuns++;
}

function endNestedRun(this: InProcessFile): void {
  this.nestedRuns--;

  if (this.nestedRuns === 0) {
    this.hasFailedRun = false;
    restoreOptions(this);
  }

  this.onNestedRunEnd?.();
}

function restoreOuterListener(
  this: InProcessFile,
  listener: UncaughtErrorListener
): boolean {
  const { exceptionListeners, rejectionListeners } = this.origin;
  const hearsExceptions = exceptionListeners.includes(listener);
  const hearsRejections = rejectionListeners.includes(listener);

  if (!hearsExceptions && !hearsRejections) return false;

  removeUncaughtErrorListener(listener);

  if (hearsExceptions) process.once('uncaughtException', listener);
  if (hearsRejections) process.once('unhandledRejection', listener);

  return true;
}

export const openInProcessFile = (
  name: string,
  reporter: ReturnType<ReporterPlugin>,
  origin: RunOrigin
): InProcessFile => {
  if (process.exitCode || retries.tracker || activeRuns.hasFailedRun)
    watchProcessEnd();

  const file: InProcessFile = {
    name,
    reporter,
    origin,
    outputChunks: [],
    started: false,
    failed: false,
    openBlocks: 0,
    nestedRuns: 0,
    hasFailedRun: false,
    onBlockEnd: undefined,
    onProcessIdle: undefined,
    onNestedRunEnd: undefined,
    restoreFileState: isolateFileState(),
    restoreTotals: undefined,
    restoreOptions: undefined,
    close,
    hold,
    trackBlock,
    startNestedRun,
    endNestedRun,
    restoreOuterListener,
  };

  errorHoist.depth -= origin.depth;
  inProcessFiles.push(file);

  return file;
};

export const failFile = (file: InProcessFile): void => {
  file.failed = true;

  noteFailedRun(file.origin.callingFile);
  watchProcessEnd();
};

export const waitForReaction = async (): Promise<void> => {
  for (let step = 0; step < reactionSteps; step++) await undefined;
};

export const keepFailure = (file: InProcessFile): void => {
  if (file.nestedRuns === 0 || !process.exitCode) return;

  failFile(file);

  if (inProcessFiles[inProcessFiles.length - 1] !== file) process.exitCode = 0;
};

export const hasOpenWork = ({
  openBlocks,
  nestedRuns,
}: InProcessFile): boolean =>
  openBlocks > 0 || nestedRuns > 0 || retries.tracker !== undefined;

const waitForNestedRun = async (file: InProcessFile): Promise<void> => {
  await new Promise<void>((resolve) => {
    file.onNestedRunEnd = resolve;
  });
  await sleep(callingFileReactionTime);
};

const waitForBlock = async (file: InProcessFile): Promise<boolean> => {
  watchProcessEnd();

  const isIdle = await new Promise<boolean>((resolve) => {
    file.onBlockEnd = () => resolve(false);
    file.onProcessIdle = () => resolve(true);
  });

  await waitForReaction();

  return isIdle;
};

export const waitForOpenWork = async (file: InProcessFile): Promise<void> => {
  while (hasOpenWork(file)) {
    if (file.nestedRuns > 0) await waitForNestedRun(file);
    else if (await waitForBlock(file)) return;
  }
};

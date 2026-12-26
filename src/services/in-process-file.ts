import type { InProcessFile, RunOrigin } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/plugin.js';
import type { UncaughtErrorListener } from '../@types/uncaught-errors.js';
import process from 'node:process';
import { setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { errorHoist } from '../configs/error-hoist.js';
import { inProcessFiles } from '../configs/in-process-file.js';
import { GLOBAL } from '../configs/poku.js';
import { retries } from '../configs/retry.js';
import { format } from './format.js';
import {
  isolateFileState,
  isolateOptions,
  isolateTotals,
} from './in-process-state.js';
import { failPendingReruns } from './retry.js';
import { removeUncaughtErrorListener } from './uncaught-errors.js';

const pendingMessage = format('● Pending: test file never ended').fail().bold();
const callingFileReactionTime = 10;

let isIdle = false;
let isWatchingProcessEnd = false;

const restoreOptions = (file: InProcessFile): void => {
  file.restoreOptions?.();
  file.restoreOptions = undefined;
};

const closeNestedFiles = (file: InProcessFile): void => {
  const nestedFiles = inProcessFiles.filter(
    ({ origin }) => origin.callingFile === file
  );

  nestedFiles.forEach(closeInProcessFile);
};

export const closeInProcessFile = (file: InProcessFile): void => {
  const index = inProcessFiles.indexOf(file);

  if (index < 0) return;
  if (file.nestedRuns > 0) closeNestedFiles(file);

  const nextFile = inProcessFiles[index + 1];

  if (nextFile) nextFile.restoreFileState = file.restoreFileState;

  errorHoist.depth += file.origin.depth;
  inProcessFiles.splice(index, 1);

  file.restoreFileState();
  file.restoreTotals?.();
  restoreOptions(file);
};

const noteIdleProcess = (): void => {
  isIdle = true;

  setTimeout(() => {
    isIdle = false;
  }, 1).unref();
};

const endOpenFiles = (): void => {
  const lastFile = inProcessFiles[inProcessFiles.length - 1];

  if (!lastFile) return;

  const outputChunks = inProcessFiles.flatMap((file) => file.outputChunks);

  let { exitCode } = process;

  for (const file of [...inProcessFiles].reverse()) {
    failPendingReruns();
    exitCode ||= file.failed ? 1 : process.exitCode;
    closeInProcessFile(file);
  }

  if (isIdle) {
    outputChunks.push(`${pendingMessage} › ${lastFile.name}\n`);
    exitCode = 1;
  }

  if (!GLOBAL.configs.quiet) process.stdout.write(outputChunks.join(''));

  process.exitCode = exitCode;
};

const watchProcessEnd = (): void => {
  if (isWatchingProcessEnd) return;

  isWatchingProcessEnd = true;

  process.on('beforeExit', noteIdleProcess);
  process.prependOnceListener('exit', endOpenFiles);
};

function startNestedRun(this: InProcessFile): void {
  watchProcessEnd();

  this.restoreTotals ??= isolateTotals();
  this.restoreOptions ??= isolateOptions();
  this.nestedRuns++;
}

function endNestedRun(this: InProcessFile): void {
  this.nestedRuns--;

  if (this.nestedRuns === 0) restoreOptions(this);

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
  if (retries.tracker) watchProcessEnd();

  const file: InProcessFile = {
    name,
    reporter,
    origin,
    outputChunks: [],
    started: false,
    failed: false,
    nestedRuns: 0,
    onNestedRunEnd: undefined,
    restoreFileState: isolateFileState(),
    restoreTotals: undefined,
    restoreOptions: undefined,
    startNestedRun,
    endNestedRun,
    restoreOuterListener,
  };

  errorHoist.depth -= origin.depth;
  inProcessFiles.push(file);

  return file;
};

export const keepFailure = (file: InProcessFile): void => {
  if (!process.exitCode) return;

  file.failed = true;

  if (inProcessFiles[inProcessFiles.length - 1] !== file) process.exitCode = 0;
};

export const waitForNestedRuns = async (file: InProcessFile): Promise<void> => {
  while (file.nestedRuns > 0) {
    await new Promise<void>((resolve) => {
      file.onNestedRunEnd = resolve;
    });
    await sleep(callingFileReactionTime);
  }
};

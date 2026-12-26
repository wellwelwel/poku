import type { Code } from '../@types/code.js';
import type {
  InProcessFile,
  NestedRun,
  NestedRuns,
  OuterTests,
} from '../@types/in-process-file.js';
import type { ReporterPlugin, StartedPlugins } from '../@types/plugin.js';
import type { UncaughtErrorListener } from '../@types/uncaught-errors.js';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { errorHoist } from '../configs/error-hoist.js';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../configs/in-process-file.js';
import { format } from './format.js';
import { confirmIdleProcess } from './idle-process.js';
import { isolateFileState, isolateRunState } from './in-process-state.js';
import { ensureListener } from './process-listener.js';
import { failReruns } from './retry.js';
import { stopProcess } from './stop-process.js';
import { removeUncaughtErrorListener } from './uncaught-errors.js';

const pendingMessage = `${format('● Pending: test file never ended').fail().bold()}`;
const callingFileReactionTime = 10;
const refusedRunsLimit = 1000;

const cleanUpPlugins = async (
  startedPlugins: StartedPlugins
): Promise<void> => {
  for (const [plugin, context] of startedPlugins) {
    try {
      await plugin.teardown?.(context);
    } catch {}
  }
};

const openNestedRuns = (): NestedRuns => {
  ensureListener('beforeExit', stopIdleFile);

  return {
    active: new Set(),
    processes: new Set(),
    onEnd: undefined,
    restoreRunState: isolateRunState(),
  };
};

function startNestedRun(
  this: InProcessFile,
  run: NestedRun
): ReturnType<NestedRun> {
  this.nestedRuns ??= openNestedRuns();

  const { nestedRuns } = this;

  return new Promise((resolve, reject) => {
    const startedPlugins: StartedPlugins = [];
    const stopRun = () => resolve(1);

    nestedRuns.active.add(stopRun);
    run(startedPlugins)
      .finally(async () => {
        await cleanUpPlugins(startedPlugins);
        nestedRuns.active.delete(stopRun);
        nestedRuns.onEnd?.();
      })
      .then(resolve, reject);
  });
}

function refuseNestedRun(this: InProcessFile): Promise<Code> {
  this.refusedRuns++;

  return this.refusedRuns > refusedRunsLimit
    ? new Promise(() => {})
    : Promise.resolve(1);
}

function restoreOuterListener(
  this: InProcessFile,
  listener: UncaughtErrorListener
): boolean {
  const { outerTests } = this;
  const hearsExceptions = outerTests.exceptionListeners.includes(listener);
  const hearsRejections = outerTests.rejectionListeners.includes(listener);

  if (!hearsExceptions && !hearsRejections) return false;

  removeUncaughtErrorListener(listener);

  if (hearsExceptions) process.once('uncaughtException', listener);
  if (hearsRejections) process.once('unhandledRejection', listener);

  return true;
}

function stop(this: InProcessFile, message: string): void {
  this.stopMessage ??= message;
  stopNestedRuns(this);
  this.stopWaiting?.();
}

export const openInProcessFile = (
  reporter: ReturnType<ReporterPlugin>,
  callingFile: InProcessFile | undefined,
  outerTests: OuterTests
): InProcessFile => {
  const file: InProcessFile = {
    reporter,
    callingFile,
    outerTests,
    started: false,
    nestedRuns: undefined,
    nestedRunsStopped: false,
    refusedRuns: 0,
    stopMessage: undefined,
    stopWaiting: undefined,
    restoreFileState: isolateFileState(),
    startNestedRun,
    refuseNestedRun,
    restoreOuterListener,
    stop,
  };

  errorHoist.depth -= outerTests.depth;
  inProcessFiles.push(file);

  if (outerTests.retries) ensureListener('exit', failOuterRetries);

  return file;
};

const findNestedFiles = (file: InProcessFile): InProcessFile[] =>
  inProcessFiles.filter(({ callingFile }) => callingFile === file);

const stopNestedRuns = (file: InProcessFile): void => {
  const { nestedRuns } = file;

  file.nestedRunsStopped = true;

  if (!nestedRuns?.active.size) return;

  for (const nestedFile of findNestedFiles(file)) {
    closeInProcessFile(nestedFile);
    nestedFile.stopWaiting?.();
  }
  for (const nestedProcess of nestedRuns.processes) stopProcess(nestedProcess);
  for (const stopRun of nestedRuns.active) stopRun();

  nestedRuns.active.clear();
  nestedRuns.onEnd?.();
};

export const waitForStop = (file: InProcessFile): Promise<void> =>
  new Promise((resolve) => {
    file.stopWaiting = resolve;
  });

export const waitForNestedRuns = async (
  nestedRuns: NestedRuns
): Promise<void> => {
  while (nestedRuns.active.size > 0) {
    await new Promise<void>((resolve) => {
      nestedRuns.onEnd = resolve;
    });
    await sleep(callingFileReactionTime);
  }
};

export const closeInProcessFile = (file: InProcessFile): void => {
  const index = inProcessFiles.indexOf(file);

  if (index < 0) return;

  stopNestedRuns(file);

  const nextFile = inProcessFiles[index + 1];

  if (nextFile) nextFile.restoreFileState = file.restoreFileState;

  errorHoist.depth += file.outerTests.depth;
  inProcessFiles.splice(index, 1);

  file.restoreFileState();
  file.nestedRuns?.restoreRunState();
};

const stopIdleFile = (): void => {
  const file = peekInProcessFile();

  if (!file || (!file.callingFile && !file.nestedRuns?.active.size)) return;
  if (confirmIdleProcess()) file.stop(pendingMessage);
};

const failOuterRetries = (): void => {
  for (const { outerTests } of inProcessFiles)
    if (outerTests.retries) failReruns(outerTests.retries);
};

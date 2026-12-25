import type { ChildProcess } from 'node:child_process';
import type { Code } from '../@types/code.js';
import type {
  InProcessFile,
  NestedRun,
  OuterTests,
} from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import type { UncaughtErrorListener } from '../@types/uncaught-errors.js';
import process from 'node:process';
import { setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { errorHoist } from '../configs/error-hoist.js';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../configs/in-process-file.js';
import { format } from './format.js';
import { confirmIdleProcess } from './idle-process.js';
import { isolateFileState, isolateRunState } from './in-process-state.js';
import { removeUncaughtErrorListener } from './uncaught-errors.js';

const pendingMessage = `${format('● Pending: test file never ended').fail().bold()}`;
const callingFileReactionTime = 10;
const nestedProcessReactionTime = 1000;
const refusedRunsLimit = 1000;
const stoppedProcesses = new Set<ChildProcess>();

const refuseNestedRun = (file: InProcessFile): Promise<Code> => {
  file.refusedRuns++;

  return file.refusedRuns > refusedRunsLimit
    ? new Promise(() => {})
    : Promise.resolve(1);
};

const startNestedRun = (
  file: InProcessFile,
  run: NestedRun
): ReturnType<NestedRun> => {
  file.restoreRunState ??= isolateRunState();

  return new Promise((resolve, reject) => {
    const stopRun = () => resolve(1);

    file.nestedRuns.add(stopRun);
    run()
      .finally(() => {
        file.nestedRuns.delete(stopRun);
        file.onNestedRunEnd?.();
      })
      .then(resolve, reject);
  });
};

const restoreOuterListener = (
  { outerTests }: InProcessFile,
  listener: UncaughtErrorListener
): boolean => {
  const hearsExceptions = outerTests.exceptionListeners.includes(listener);
  const hearsRejections = outerTests.rejectionListeners.includes(listener);

  if (!hearsExceptions && !hearsRejections) return false;

  removeUncaughtErrorListener(listener);

  if (hearsExceptions) process.once('uncaughtException', listener);
  if (hearsRejections) process.once('unhandledRejection', listener);

  return true;
};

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
    nestedRunsStopped: false,
    refusedRuns: 0,
    nestedRuns: new Set(),
    nestedProcesses: new Set(),
    stopMessage: undefined,
    onNestedRunEnd: undefined,
    stopWaiting: undefined,
    restoreFileState: isolateFileState(),
    restoreRunState: undefined,
    startNestedRun: (run) => startNestedRun(file, run),
    refuseNestedRun: () => refuseNestedRun(file),
    restoreOuterListener: (listener) => restoreOuterListener(file, listener),
    stop: (message) => stopInProcessFile(file, message),
  };

  errorHoist.depth -= outerTests.depth;
  inProcessFiles.push(file);

  return file;
};

const endProcess = (nestedProcess: ChildProcess): void => {
  nestedProcess.kill('SIGKILL');
  nestedProcess.stdout?.destroy();
  nestedProcess.stderr?.destroy();
};

const stopProcess = (nestedProcess: ChildProcess): void => {
  stoppedProcesses.add(nestedProcess);
  nestedProcess.once('close', () => stoppedProcesses.delete(nestedProcess));
  nestedProcess.kill();

  setTimeout(() => {
    endProcess(nestedProcess);
  }, nestedProcessReactionTime).unref();
};

const stopNestedRuns = (file: InProcessFile): void => {
  file.nestedRunsStopped = true;

  if (file.nestedRuns.size === 0) return;

  const nestedFiles = inProcessFiles.filter(
    ({ callingFile }) => callingFile === file
  );

  for (const nestedFile of nestedFiles) {
    closeInProcessFile(nestedFile);
    nestedFile.stopWaiting?.();
  }
  for (const nestedProcess of file.nestedProcesses) stopProcess(nestedProcess);
  for (const stopRun of file.nestedRuns) stopRun();

  file.nestedRuns.clear();
  file.onNestedRunEnd?.();
};

const stopInProcessFile = (file: InProcessFile, message: string): void => {
  file.stopMessage ??= message;
  stopNestedRuns(file);
  file.stopWaiting?.();
};

export const waitForStop = (file: InProcessFile): Promise<void> =>
  new Promise((resolve) => {
    file.stopWaiting = resolve;
  });

export const waitForNestedRuns = async (file: InProcessFile): Promise<void> => {
  while (file.nestedRuns.size > 0) {
    await new Promise<void>((resolve) => {
      file.onNestedRunEnd = resolve;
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
  file.restoreRunState?.();
};

const stopIdleFile = (): void => {
  const file = peekInProcessFile();

  if (!file || (!file.callingFile && file.nestedRuns.size === 0)) return;
  if (confirmIdleProcess()) stopInProcessFile(file, pendingMessage);
};

process.on('beforeExit', stopIdleFile);
process.on('exit', () => {
  stoppedProcesses.forEach(endProcess);
});

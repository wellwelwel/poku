import type { Code } from '../@types/code.js';
import type {
  InProcessFile,
  NestedRun,
  OuterTests,
} from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import process from 'node:process';
import { setImmediate } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { errorHoist } from '../configs/error-hoist.js';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../configs/in-process-file.js';
import { format } from './format.js';
import { isolateFileState, isolateRunState } from './in-process-state.js';

const pendingMessage = `${format('● Pending: test file never ended').fail().bold()}`;
const callingFileReactionTime = 10;
const refusedRunsLimit = 1000;
const idleTurnsLimit = 100;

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
    idleTurns: 0,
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
    stop: (message) => stopInProcessFile(file, message),
  };

  errorHoist.depth -= outerTests.depth;
  inProcessFiles.push(file);

  return file;
};

const stopNestedRuns = (file: InProcessFile): void => {
  if (file.nestedRuns.size === 0) return;

  file.nestedRunsStopped = true;

  const nestedFiles = inProcessFiles.filter(
    ({ callingFile }) => callingFile === file
  );

  for (const nestedFile of nestedFiles.reverse()) {
    closeInProcessFile(nestedFile);
    nestedFile.stopWaiting?.();
  }
  for (const nestedProcess of file.nestedProcesses) nestedProcess.kill();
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

  if (file.idleTurns >= idleTurnsLimit) {
    stopInProcessFile(file, pendingMessage);
    return;
  }

  setImmediate(() => {
    file.idleTurns++;
  });
};

process.on('beforeExit', stopIdleFile);

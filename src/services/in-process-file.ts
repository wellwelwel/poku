import type { Code } from '../@types/code.js';
import type { InProcessFile, NestedRun } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import process from 'node:process';
import { setImmediate } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../configs/in-process-file.js';
import { format } from './format.js';
import { isolateFileState, isolateRunState } from './in-process-state.js';

const pendingMessage = `${format('● Pending: test file never ended').fail().bold()}`;
const callingFileReactionTime = 10;
const refusedRunsLimit = 1000;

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
  if (file.nestedRunsStopped) return refuseNestedRun(file);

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
  callingFile: InProcessFile | undefined
): InProcessFile => {
  const file: InProcessFile = {
    reporter,
    callingFile,
    started: false,
    idle: false,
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
    stop: (message) => stopInProcessFile(file, message),
  };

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

  inProcessFiles.splice(index, 1);

  file.restoreFileState();
  file.restoreRunState?.();
};

const stopIdleFile = (): void => {
  const file = peekInProcessFile();

  if (!file || (!file.callingFile && file.nestedRuns.size === 0)) return;

  if (file.idle) {
    stopInProcessFile(file, pendingMessage);
    return;
  }

  setImmediate(() => {
    file.idle = true;
  });
};

process.on('beforeExit', stopIdleFile);

import type { ProcessEventMap } from 'node:process';
import type { ReporterPlugin } from './plugin.js';
import type { UncaughtErrorListener } from './uncaught-errors.js';

type ProcessListener<Event extends keyof ProcessEventMap> = (
  ...eventArguments: ProcessEventMap[Event]
) => void;

export type RunOrigin = {
  callingFile: InProcessFile | undefined;
  depth: number;
  exceptionListeners: ProcessListener<'uncaughtException'>[];
  rejectionListeners: ProcessListener<'unhandledRejection'>[];
};

export type InProcessFile = {
  name: string;
  reporter: ReturnType<ReporterPlugin>;
  origin: RunOrigin;
  outputChunks: string[];
  started: boolean;
  failed: boolean;
  nestedRuns: number;
  hasFailedRun: boolean;
  onNestedRunEnd: (() => void) | undefined;
  restoreFileState: () => void;
  restoreTotals: (() => void) | undefined;
  restoreOptions: (() => void) | undefined;
  close: (this: InProcessFile) => void;
  startNestedRun: (this: InProcessFile) => void;
  endNestedRun: (this: InProcessFile) => void;
  restoreOuterListener: (
    this: InProcessFile,
    listener: UncaughtErrorListener
  ) => boolean;
};

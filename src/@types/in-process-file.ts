import type { ProcessEventMap } from 'node:process';
import type { ReporterPlugin } from './plugin.js';
import type { Configs } from './poku.js';
import type { UncaughtErrorListener } from './uncaught-errors.js';

type ProcessListener<Event extends keyof ProcessEventMap> = (
  ...eventArguments: ProcessEventMap[Event]
) => void;

export type RunOrigin = {
  callingFile: InProcessFile | undefined;
  configs: Configs;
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
  nestedRuns: number;
  onNestedRunEnd: (() => void) | undefined;
  restoreFileState: () => void;
  restoreRunState: (() => void) | undefined;
  startNestedRun: (this: InProcessFile) => void;
  endNestedRun: (this: InProcessFile) => void;
  restoreOuterListener: (
    this: InProcessFile,
    listener: UncaughtErrorListener
  ) => boolean;
};

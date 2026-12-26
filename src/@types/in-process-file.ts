import type { ChildProcess } from 'node:child_process';
import type { ProcessEventMap } from 'node:process';
import type { Code } from './code.js';
import type { ReporterPlugin, StartedPlugins } from './plugin.js';
import type { RetryTracker } from './retry.js';
import type { UncaughtErrorListener } from './uncaught-errors.js';

type ProcessListener<Event extends keyof ProcessEventMap> = (
  ...eventArguments: ProcessEventMap[Event]
) => void;

export type NestedRun = (
  startedPlugins: StartedPlugins
) => Promise<Code | undefined>;

export type OuterTests = {
  depth: number;
  retries: RetryTracker | undefined;
  exceptionListeners: ProcessListener<'uncaughtException'>[];
  rejectionListeners: ProcessListener<'unhandledRejection'>[];
};

export type NestedRuns = {
  active: Set<() => void>;
  processes: Set<ChildProcess>;
  onEnd: (() => void) | undefined;
  restoreRunState: () => void;
};

export type InProcessFile = {
  reporter: ReturnType<ReporterPlugin>;
  callingFile: InProcessFile | undefined;
  outerTests: OuterTests;
  started: boolean;
  nestedRuns: NestedRuns | undefined;
  nestedRunsStopped: boolean;
  refusedRuns: number;
  stopMessage: string | undefined;
  stopWaiting: (() => void) | undefined;
  restoreFileState: () => void;
  startNestedRun: (
    this: InProcessFile,
    run: NestedRun
  ) => ReturnType<NestedRun>;
  refuseNestedRun: (this: InProcessFile) => Promise<Code>;
  restoreOuterListener: (
    this: InProcessFile,
    listener: UncaughtErrorListener
  ) => boolean;
  stop: (this: InProcessFile, message: string) => void;
};

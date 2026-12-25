import type { ChildProcess } from 'node:child_process';
import type { ProcessEventMap } from 'node:process';
import type { Code } from './code.js';
import type { ReporterPlugin } from './plugin.js';
import type { UncaughtErrorListener } from './uncaught-errors.js';

type ProcessListener<Event extends keyof ProcessEventMap> = (
  ...eventArguments: ProcessEventMap[Event]
) => void;

export type NestedRun = () => Promise<Code | undefined>;

export type OuterTests = {
  depth: number;
  exceptionListeners: ProcessListener<'uncaughtException'>[];
  rejectionListeners: ProcessListener<'unhandledRejection'>[];
};

export type InProcessFile = {
  reporter: ReturnType<ReporterPlugin>;
  callingFile: InProcessFile | undefined;
  outerTests: OuterTests;
  started: boolean;
  nestedRunsStopped: boolean;
  refusedRuns: number;
  nestedRuns: Set<() => void>;
  nestedProcesses: Set<ChildProcess>;
  stopMessage: string | undefined;
  onNestedRunEnd: (() => void) | undefined;
  stopWaiting: (() => void) | undefined;
  restoreFileState: () => void;
  restoreRunState: (() => void) | undefined;
  startNestedRun: (run: NestedRun) => ReturnType<NestedRun>;
  refuseNestedRun: () => Promise<Code>;
  restoreOuterListener: (listener: UncaughtErrorListener) => boolean;
  stop: (message: string) => void;
};

import type { ChildProcess } from 'node:child_process';
import type { Code } from './code.js';
import type { ReporterPlugin } from './plugin.js';

export type NestedRun = () => Promise<Code | undefined>;

export type OuterTests = {
  depth: number;
  listeners: NodeJS.UncaughtExceptionListener[];
};

export type InProcessFile = {
  reporter: ReturnType<ReporterPlugin>;
  callingFile: InProcessFile | undefined;
  outerTests: OuterTests;
  started: boolean;
  idleTurns: number;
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
  stop: (message: string) => void;
};

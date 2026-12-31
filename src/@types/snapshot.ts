import type { AssertSnapshot, ProcessAssertionOptions } from './assert.js';
import type { AssertionCaptureState } from './assertion-capture.js';
import type { InProcessFile } from './in-process-file.js';
import type { Global } from './poku.js';
import type { RetryScope } from './retry.js';

export type SnapshotMode = 'new' | 'all' | 'none';

export type SnapshotLiteral = {
  text: string;
  end: number;
};

export type SnapshotCore = {
  serialize: (value: unknown) => string;
  processAssert: (
    callback: () => void,
    options: ProcessAssertionOptions
  ) => void;
  deferToCapture: (capture: AssertionCaptureState, report: () => void) => void;
  peekInProcessFile: () => InProcessFile | undefined;
  GLOBAL: Pick<Global, 'configs'>;
  argv: string[];
  env: NodeJS.ProcessEnv;
  hasOnly: boolean;
  stackStartFn: AssertSnapshot;
};

export type StoredSnapshots = {
  stored: Map<string, string>;
  problem: string | undefined;
};

export type SnapshotTake = {
  value: string;
  holders: Set<RetryScope | undefined>;
};

export type SnapshotStore = StoredSnapshots & {
  path: string;
  location: string;
  mode: SnapshotMode;
  owner: InProcessFile | undefined;
  core: SnapshotCore;
  taken: Map<string, SnapshotTake>;
  captured: WeakMap<AssertionCaptureState, Map<string, string>>;
  watched: WeakSet<RetryScope>;
};

export type SnapshotFailure = {
  reason: string;
  values?: {
    actual: string;
    expected: string;
    advice: string;
  };
};

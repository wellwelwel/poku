import type { AssertSnapshot, ProcessAssertionOptions } from './assert.js';
import type { AssertionCaptureState } from './assertion-capture.js';
import type { InProcessFile } from './in-process-file.js';
import type { RetryScope } from './retry.js';

export type SnapshotMode = 'new' | 'all' | 'none';

export type SnapshotCore = {
  processAssert: (
    callback: () => void,
    options: ProcessAssertionOptions
  ) => void;
  peekInProcessFile: () => InProcessFile | undefined;
  stackStartFn: AssertSnapshot;
};

export type SnapshotModule = {
  createSnapshot: (core: SnapshotCore) => AssertSnapshot;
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
  taken: Map<string, SnapshotTake>;
  captured: WeakMap<AssertionCaptureState, Map<string, string>>;
  attempted: WeakSet<RetryScope>;
};

export type SnapshotFailure = {
  reason: string;
  values?: {
    actual: string;
    expected: string;
    advice: string;
  };
};

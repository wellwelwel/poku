import type {
  AssertFileSnapshot,
  AssertSnapshot,
  ProcessAssertionOptions,
} from './assert.js';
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
  stackStartFn: AssertSnapshot | AssertFileSnapshot;
};

export type StoredSnapshots = {
  stored: Map<string, string>;
  problem: string | undefined;
};

export type StoredText = {
  isSame: boolean;
  text: string | undefined;
};

export type SnapshotTake = {
  unsaved: string | undefined;
};

export type HeldSnapshotTake = SnapshotTake & {
  holders: Set<RetryScope | undefined>;
};

export type SnapshotChange = [name: string, value: string];

export type SnapshotStore = {
  owner: InProcessFile | undefined;
  mode: SnapshotMode;
  isOpen: boolean;
  stored: Map<string, string>;
  taken: Map<string, HeldSnapshotTake>;
  captured: WeakMap<AssertionCaptureState, Map<string, SnapshotTake>>;
  watched: WeakSet<RetryScope>;
  save: (changes: SnapshotChange[]) => void;
  onClose: () => void;
};

export type NamedSnapshotStore = SnapshotStore & {
  path: string;
  location: string;
  problem: string | undefined;
};

export type FileSnapshotStore = SnapshotStore & {
  directory: string;
};

export type SnapshotPlace = {
  name: string;
  path: string;
  location: string;
};

export type SnapshotWords = {
  failureTitle: (name: string) => string;
  missing: (location: string) => string;
  reused: (name: string) => string;
  reusedAdvice: string;
  print: (text: string) => string;
};

export type SnapshotFailure = {
  reason: string;
  values?: {
    actual: string;
    expected: string;
    advice: string;
  };
};

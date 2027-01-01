import type { InProcessFile } from '../@types/in-process-file.js';
import type { NamedSnapshotStore, SnapshotCore } from '../@types/snapshot.js';
import { relative } from 'node:path';
import process from 'node:process';
import { cwd } from '../configs/cwd.js';
import { format } from './format.js';
import { findSnapshotPath, readStored, writeChanges } from './snapshot-file.js';
import {
  createStore,
  createStoreOpener,
  notice,
  saveTo,
} from './snapshot-lifecycle.js';
import { log } from './write.js';

const isPartialRun = (
  { GLOBAL, hasOnly }: SnapshotCore,
  { owner }: NamedSnapshotStore
): boolean => {
  const { testNamePattern, testSkipPattern } = GLOBAL.configs;

  return (
    hasOnly ||
    Boolean(testNamePattern || testSkipPattern) ||
    Boolean(process.exitCode || owner?.failed)
  );
};

const listUnused = (core: SnapshotCore, store: NamedSnapshotStore): void => {
  const { mode, location, stored, taken } = store;

  if (mode !== 'all' || isPartialRun(core, store)) return;

  const unused = [...stored.keys()].filter((name) => !taken.has(name));

  if (unused.length === 0) return;

  notice(`Snapshots not used in this run, kept › ${location}`);

  for (const name of unused) log(format(`  ${name}`).dim());
};

const createNamedStore = (
  core: SnapshotCore,
  owner: InProcessFile | undefined
): NamedSnapshotStore | undefined => {
  const path = findSnapshotPath(core, owner);

  if (!path) return;

  const location = relative(cwd, path);
  const store: NamedSnapshotStore = {
    ...createStore(core, owner),
    ...readStored(path, owner),
    path,
    location,
    save: (changes) =>
      saveTo(location, store, changes, () => writeChanges(store, changes)),
    onClose: () => listUnused(core, store),
  };

  return store;
};

export const openNamedStore = createStoreOpener(createNamedStore);

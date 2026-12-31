import type { InProcessFile } from '../@types/in-process-file.js';
import type { SnapshotCore, SnapshotStore } from '../@types/snapshot.js';
import { relative } from 'node:path';
import process from 'node:process';
import { cwd } from '../configs/cwd.js';
import { getSnapshotMode } from '../parsers/snapshot-mode.js';
import { format } from './format.js';
import { explainRefusal } from './snapshot-access.js';
import { findSnapshotPath, readStored, writeChanges } from './snapshot-file.js';
import { log } from './write.js';

const openStores = new Map<InProcessFile | undefined, SnapshotStore>();

const isExiting = (): boolean =>
  '_exiting' in process && process._exiting === true;

const notice = (text: string): void => {
  log(`${format('ℹ').info().bold()} ${format(text).bold()}`);
};

const failOwner = ({ owner }: SnapshotStore): void => {
  process.exitCode = 1;

  if (!owner) return;

  owner.failed = true;
  owner.hasFailedRun = true;
};

const saveChanges = (store: SnapshotStore): void => {
  const { location, owner, stored, taken } = store;
  const changes = [...taken]
    .map(([name, { value }]): [string, string] => [name, value])
    .filter(([name, value]) => stored.get(name) !== value);

  if (changes.length === 0) return;

  try {
    writeChanges(store, changes);
  } catch (error) {
    const reason = explainRefusal(error, 'write', owner);

    failOwner(store);
    log(format(`✘ Snapshots not written to ${location}: ${reason}`).fail());

    return;
  }

  const updated = changes.filter(([name]) => stored.has(name)).length;
  const totals = [
    [changes.length - updated, 'written'],
    [updated, 'updated'],
  ]
    .filter(([total]) => total !== 0)
    .map((parts) => parts.join(' '))
    .join(', ');

  store.stored = new Map([...stored, ...changes]);

  notice(`Snapshots: ${totals} › ${location}`);
};

const isPartialRun = ({ owner, core }: SnapshotStore): boolean => {
  const { GLOBAL, hasOnly } = core;
  const { testNamePattern, testSkipPattern } = GLOBAL.configs;

  return (
    hasOnly ||
    Boolean(testNamePattern || testSkipPattern) ||
    Boolean(process.exitCode || owner?.failed)
  );
};

const listUnused = (store: SnapshotStore): void => {
  const { mode, location, stored, taken } = store;

  if (mode !== 'all' || isPartialRun(store)) return;

  const unused = [...stored.keys()].filter((name) => !taken.has(name));

  if (unused.length === 0) return;

  notice(`Snapshots not used in this run, kept › ${location}`);

  for (const name of unused) log(format(`  ${name}`).dim());
};

const closeOpenStores = (): void => {
  for (const store of openStores.values()) closeStore(store);
};

const closeStore = (store: SnapshotStore): void => {
  if (!openStores.delete(store.owner)) return;
  if (openStores.size === 0) process.removeListener('exit', closeOpenStores);

  saveChanges(store);
  listUnused(store);
};

const closeWithOwner = (store: SnapshotStore, owner: InProcessFile): void => {
  const { close } = owner;

  owner.close = () => {
    closeStore(store);
    close.call(owner);
  };
};

export const openStore = (core: SnapshotCore): SnapshotStore | undefined => {
  const owner = core.peekInProcessFile();
  const knownStore = openStores.get(owner);

  if (knownStore) return knownStore;

  const path = findSnapshotPath(core, owner);

  if (!path) return;

  const store: SnapshotStore = {
    path,
    location: relative(cwd, path),
    mode: getSnapshotMode(core),
    owner,
    core,
    taken: new Map(),
    captured: new WeakMap(),
    watched: new WeakSet(),
    ...readStored(path, owner),
  };

  if (openStores.size === 0) process.once('exit', closeOpenStores);
  if (owner) closeWithOwner(store, owner);

  openStores.set(owner, store);

  return store;
};

export const saveIfClosed = (store: SnapshotStore): void => {
  if (isExiting() || openStores.get(store.owner) !== store) saveChanges(store);
};

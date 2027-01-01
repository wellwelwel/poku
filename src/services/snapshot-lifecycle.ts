import type { InProcessFile } from '../@types/in-process-file.js';
import type {
  SnapshotChange,
  SnapshotCore,
  SnapshotStore,
} from '../@types/snapshot.js';
import process from 'node:process';
import { getSnapshotMode } from '../parsers/snapshot-mode.js';
import { format } from './format.js';
import { explainRefusal } from './snapshot-access.js';
import { log } from './write.js';

const isExiting = (): boolean =>
  '_exiting' in process && process._exiting === true;

export const notice = (text: string): void => {
  log(`${format('ℹ').info().bold()} ${format(text).bold()}`);
};

const failOwner = ({ owner }: SnapshotStore): void => {
  process.exitCode = 1;

  if (!owner) return;

  owner.failed = true;
  owner.hasFailedRun = true;
};

export const saveTo = (
  location: string,
  store: SnapshotStore,
  changes: SnapshotChange[],
  write: () => void
): void => {
  const { owner, stored } = store;

  try {
    write();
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

  for (const [name, value] of changes) stored.set(name, value);

  notice(`Snapshots: ${totals} › ${location}`);
};

const saveChanges = ({ stored, taken, save }: SnapshotStore): void => {
  const changes: SnapshotChange[] = [];

  for (const [name, { unsaved }] of taken)
    if (unsaved !== undefined && stored.get(name) !== unsaved)
      changes.push([name, unsaved]);

  if (changes.length > 0) save(changes);
};

export const saveIfClosed = (store: SnapshotStore): void => {
  if (!store.isOpen || isExiting()) saveChanges(store);
};

export const createStore = (
  core: SnapshotCore,
  owner: InProcessFile | undefined
): Omit<SnapshotStore, 'save' | 'onClose'> => ({
  owner,
  mode: getSnapshotMode(core),
  isOpen: true,
  stored: new Map(),
  taken: new Map(),
  captured: new WeakMap(),
  watched: new WeakSet(),
});

export const createStoreOpener = <Store extends SnapshotStore>(
  create: (
    core: SnapshotCore,
    owner: InProcessFile | undefined
  ) => Store | undefined
) => {
  const openStores = new Map<InProcessFile | undefined, Store>();

  const closeOpenStores = (): void => {
    for (const store of openStores.values()) closeStore(store);
  };

  const closeStore = (store: Store): void => {
    if (!openStores.delete(store.owner)) return;
    if (openStores.size === 0) process.removeListener('exit', closeOpenStores);

    store.isOpen = false;

    saveChanges(store);
    store.onClose();
  };

  const closeWithOwner = (store: Store, owner: InProcessFile): void => {
    const { close } = owner;

    owner.close = () => {
      closeStore(store);
      close.call(owner);
    };
  };

  return (core: SnapshotCore): Store | undefined => {
    const owner = core.peekInProcessFile();
    const knownStore = openStores.get(owner);

    if (knownStore) return knownStore;

    const store = create(core, owner);

    if (!store) return;
    if (openStores.size === 0) process.once('exit', closeOpenStores);
    if (owner) closeWithOwner(store, owner);

    openStores.set(owner, store);

    return store;
  };
};

import type { InProcessFile } from '../@types/in-process-file.js';
import type { Global } from '../@types/poku.js';
import type { SnapshotStore, StoredSnapshots } from '../@types/snapshot.js';
import fs from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import process, { argv, pid } from 'node:process';
import { threadId } from 'node:worker_threads';
import { cwd } from '../configs/cwd.js';
import { getSharedState } from '../configs/shared-state.js';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import { hasOnly } from '../parsers/get-arg.js';
import {
  parseSnapshotFile,
  printSnapshotFile,
} from '../parsers/snapshot-format.js';
import { getSnapshotMode } from '../parsers/snapshot-mode.js';
import { format } from './format.js';
import { explainReadProblem, explainRefusal } from './snapshot-access.js';
import { stopPrintingAsText } from './snapshot-failure.js';
import { log } from './write.js';

const {
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} = fs;

const cliPath = join('lib', 'bin', 'index.js');
const openStores = new Map<InProcessFile | undefined, SnapshotStore>();

const isExiting = (): boolean =>
  '_exiting' in process && process._exiting === true;

const notice = (text: string): void => {
  log(`${format('ℹ').info().bold()} ${format(text).bold()}`);
};

const isPokuCli = (mainPath: string): boolean => {
  try {
    const path = realpathSync(mainPath);

    if (!path.endsWith(cliPath)) return false;

    const manifest = join(path, '..', '..', '..', 'package.json');

    return JSON.parse(readFileSync(manifest, 'utf8')).name === 'poku';
  } catch {
    return false;
  }
};

const findTestPath = (owner: InProcessFile | undefined): string | undefined => {
  if (owner) return resolve(cwd, owner.name);

  const [, mainPath] = argv;

  if (mainPath && !isPokuCli(mainPath)) return mainPath;
};

const readStored = (
  path: string,
  owner: InProcessFile | undefined
): StoredSnapshots => {
  try {
    return {
      stored: parseSnapshotFile(readFileSync(path, 'utf8')),
      problem: undefined,
    };
  } catch (error) {
    const isMissing =
      error instanceof Error && 'code' in error && error.code === 'ENOENT';

    return {
      stored: new Map(),
      problem: isMissing ? undefined : explainReadProblem(error, owner),
    };
  }
};

const replaceFile = (path: string, content: string): void => {
  const temporaryPath = `${path}.${pid}-${threadId}${SNAPSHOT_EXTENSION}`;

  try {
    writeFileSync(temporaryPath, content);
    renameSync(temporaryPath, path);
  } catch (error) {
    rmSync(temporaryPath, { force: true });

    throw error;
  }
};

const writeChanges = (
  { path, owner }: SnapshotStore,
  changes: [name: string, value: string][]
): void => {
  const { stored, problem } = readStored(path, owner);

  if (problem) throw new Error(problem);

  mkdirSync(dirname(path), { recursive: true });
  replaceFile(path, printSnapshotFile(new Map([...stored, ...changes])));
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

const isPartialRun = ({ owner }: SnapshotStore): boolean => {
  const { configs } = getSharedState<Pick<Global, 'configs'>>('GLOBAL', {
    configs: {},
  });
  const { testNamePattern, testSkipPattern } = configs;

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

  saveChanges(store);
  listUnused(store);

  if (openStores.size > 0) return;

  process.removeListener('exit', closeOpenStores);

  if (!isExiting()) stopPrintingAsText();
};

const closeWithOwner = (store: SnapshotStore, owner: InProcessFile): void => {
  const { close } = owner;

  owner.close = () => {
    closeStore(store);
    close.call(owner);
  };
};

export const openStore = (
  owner: InProcessFile | undefined
): SnapshotStore | undefined => {
  const knownStore = openStores.get(owner);

  if (knownStore) return knownStore;

  const testPath = findTestPath(owner);

  if (!testPath) return;

  const path = join(
    dirname(testPath),
    '__snapshots__',
    `${basename(testPath)}${SNAPSHOT_EXTENSION}`
  );
  const store: SnapshotStore = {
    path,
    location: relative(cwd, path),
    mode: getSnapshotMode(),
    owner,
    taken: new Map(),
    captured: new WeakMap(),
    attempted: new WeakSet(),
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

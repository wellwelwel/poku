import type { InProcessFile } from '../@types/in-process-file.js';
import type {
  NamedSnapshotStore,
  SnapshotChange,
  SnapshotCore,
  StoredSnapshots,
} from '../@types/snapshot.js';
import fs from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pid } from 'node:process';
import { cwd } from '../configs/cwd.js';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import {
  parseSnapshotFile,
  printSnapshotFile,
} from '../parsers/snapshot-format.js';
import { explainRefusal, isMissing } from './snapshot-access.js';

const {
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} = fs;

const cliPath = join('lib', 'bin', 'index.js');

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

export const findTestPath = (
  { argv }: SnapshotCore,
  owner: InProcessFile | undefined
): string | undefined => {
  if (owner) return resolve(cwd, owner.name);

  const [, mainPath] = argv;

  if (mainPath && !isPokuCli(mainPath)) return mainPath;
};

const writeWithFolder = (path: string, content: string): void => {
  try {
    writeFileSync(path, content);
  } catch (error) {
    if (!isMissing(error)) throw error;

    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
};

export const replaceFile = (path: string, content: string): void => {
  const unique = Math.random().toString(36).slice(2);
  const temporaryPath = `${path}.${pid}-${unique}${SNAPSHOT_EXTENSION}`;

  try {
    writeWithFolder(temporaryPath, content);
    renameSync(temporaryPath, path);
  } catch (error) {
    rmSync(temporaryPath, { force: true });

    throw error;
  }
};

export const findSnapshotPath = (
  core: SnapshotCore,
  owner: InProcessFile | undefined
): string | undefined => {
  const testPath = findTestPath(core, owner);

  if (!testPath) return;

  return join(
    dirname(testPath),
    '__snapshots__',
    `${basename(testPath)}${SNAPSHOT_EXTENSION}`
  );
};

export const readStored = (
  path: string,
  owner: InProcessFile | undefined
): StoredSnapshots => {
  try {
    return {
      stored: parseSnapshotFile(readFileSync(path, 'utf8')),
      problem: undefined,
    };
  } catch (error) {
    return {
      stored: new Map(),
      problem: isMissing(error)
        ? undefined
        : explainRefusal(error, 'read', owner),
    };
  }
};

export const writeChanges = (
  { path, owner }: NamedSnapshotStore,
  changes: SnapshotChange[]
): void => {
  const { stored, problem } = readStored(path, owner);

  if (problem) throw new Error(problem);

  replaceFile(path, printSnapshotFile(new Map([...stored, ...changes])));
};

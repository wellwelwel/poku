import type { InProcessFile } from '../@types/in-process-file.js';
import type {
  NamedSnapshotStore,
  SnapshotChange,
  SnapshotCore,
  StoredSnapshots,
} from '../@types/snapshot.js';
import fs from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pid } from 'node:process';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import {
  parseSnapshotFile,
  printSnapshotFile,
} from '../parsers/snapshot-format.js';
import {
  explainRefusal,
  isAlreadyThere,
  isMissing,
} from './snapshot-access.js';
import { findTestPath } from './snapshot-test-file.js';

const { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } = fs;

const createTemporaryFile = (path: string, content: string): string => {
  let index = 0;

  while (true) {
    const temporaryPath = `${path}.${pid}-${index}${SNAPSHOT_EXTENSION}`;

    try {
      writeFileSync(temporaryPath, content, { flag: 'wx' });

      return temporaryPath;
    } catch (error) {
      if (isAlreadyThere(error)) {
        index++;
        continue;
      }

      if (!isMissing(error)) rmSync(temporaryPath, { force: true });

      throw error;
    }
  }
};

const createWithFolder = (path: string, content: string): string => {
  try {
    return createTemporaryFile(path, content);
  } catch (error) {
    if (!isMissing(error)) throw error;

    mkdirSync(dirname(path), { recursive: true });

    return createTemporaryFile(path, content);
  }
};

export const replaceFile = (path: string, content: string): void => {
  const temporaryPath = createWithFolder(path, content);

  try {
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

import type { InProcessFile } from '../@types/in-process-file.js';
import type {
  NamedSnapshotStore,
  SnapshotChange,
  SnapshotCore,
  StoredSnapshots,
} from '../@types/snapshot.js';
import fs from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import {
  parseSnapshotFile,
  printSnapshotFile,
} from '../parsers/snapshot-format.js';
import { explainRefusal, isMissing } from './snapshot-access.js';
import { findTestPath } from './snapshot-test-file.js';
import { writeText } from './snapshot-writing.js';

const { readFileSync } = fs;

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

  writeText(path, printSnapshotFile(new Map([...stored, ...changes])));
};

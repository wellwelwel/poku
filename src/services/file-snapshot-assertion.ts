import type { AssertFileSnapshot } from '../@types/assert.js';
import type {
  FileSnapshotStore,
  SnapshotCore,
  SnapshotFailure,
  SnapshotPlace,
  SnapshotWords,
  StoredText,
} from '../@types/snapshot.js';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { cwd } from '../configs/cwd.js';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import { TEST_FILE_PATTERN } from '../configs/test-file-pattern.js';
import { printLines } from '../parsers/snapshot-text.js';
import { openFileStore } from './file-snapshot-store.js';
import { readStoredText } from './file-snapshot-text.js';
import { explainRefusal } from './snapshot-access.js';
import { createComparison } from './snapshot-comparison.js';
import { missingTestFile, unreadableFile } from './snapshot-failure.js';

const WITHOUT_FILE_NAME = /^\s*$|[\\/]$/;

const words: SnapshotWords = {
  failureTitle: () => '',
  missing: (location) => `There is no ${location}`,
  reused: (location) =>
    `${location} was already used in this run for another text`,
  reusedAdvice: 'the first text, give each one a file of its own',
  print: printLines,
};

const missingPath: SnapshotFailure = {
  reason:
    'assert.fileSnapshot needs the path of a file, as in assert.fileSnapshot(html, "./pages/home.html")',
};

const describeType = (value: unknown): string => {
  if (value === null || value === undefined) return String(value);
  if (Array.isArray(value)) return 'an array';

  return typeof value === 'object' ? 'an object' : `a ${typeof value}`;
};

const notText = (value: unknown): SnapshotFailure => ({
  reason: `assert.fileSnapshot needs a text, and received ${describeType(value)}. Convert it first, as in JSON.stringify(value, null, 2)`,
});

const findPathProblem = (location: string): SnapshotFailure | undefined => {
  if (location.endsWith(SNAPSHOT_EXTENSION))
    return {
      reason: `${location} has the extension that assert.snapshot uses. Give the file the extension of its content`,
    };

  if (TEST_FILE_PATTERN.test(location))
    return {
      reason: `${location} would run as a test. Take ".test." or ".spec." out of its path`,
    };
};

const findPlace = (
  { directory }: FileSnapshotStore,
  path: string
): SnapshotPlace => {
  const location = isAbsolute(path)
    ? relative(cwd, path)
    : join(directory, path);

  return { name: location, location, path: resolve(cwd, location) };
};

const trackStored = (
  store: FileSnapshotStore,
  { name, path }: SnapshotPlace,
  text: string
): StoredText => {
  const stored = readStoredText(path, text);

  if (stored.isSame && store.mode !== 'all') return stored;

  const storedText = stored.isSame ? text : stored.text;

  if (storedText === undefined) store.stored.delete(name);
  else store.stored.set(name, storedText);

  return { isSame: stored.isSame, text: storedText };
};

export const createFileSnapshot = (core: SnapshotCore): AssertFileSnapshot => {
  const { fail, check } = createComparison(core, words);

  return (text, path) => {
    if (typeof path !== 'string' || WITHOUT_FILE_NAME.test(path))
      return fail('', missingPath);
    if (typeof text !== 'string') return fail('', notText(text));

    const store = openFileStore(core);

    if (!store) return fail('', missingTestFile);

    const place = findPlace(store, path);
    const { location } = place;
    const pathProblem = findPathProblem(location);

    if (pathProblem) return fail('', pathProblem);

    let stored: StoredText;

    try {
      stored = trackStored(store, place, text);
    } catch (error) {
      const problem = explainRefusal(error, 'read', store.owner);

      return fail('', unreadableFile(location, problem));
    }

    check(store, place, text, stored);
  };
};

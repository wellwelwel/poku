import type { AssertFileSnapshot } from '../@types/assert.js';
import type {
  FileSnapshotStore,
  SnapshotCore,
  SnapshotFailure,
  SnapshotPlace,
  SnapshotWords,
  StoredText,
} from '../@types/snapshot.js';
import { resolve } from 'node:path';
import { cwd } from '../configs/cwd.js';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import { TEST_FILE_PATTERN } from '../configs/test-file-pattern.js';
import { printLines } from '../parsers/snapshot-text.js';
import { findLocation } from './file-snapshot-location.js';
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

const outsideFolder = (path: string): SnapshotFailure => ({
  reason: `${path} is outside ${cwd}, the folder where Poku runs. Give the file a path inside it, or run Poku from the root of the project`,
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

    const requestedPath = resolve(store.directory, path);
    const location = findLocation(requestedPath);

    if (location === undefined) return fail('', outsideFolder(requestedPath));

    const pathProblem = findPathProblem(location);

    if (pathProblem) return fail('', pathProblem);

    const place = { name: location, location, path: requestedPath };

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

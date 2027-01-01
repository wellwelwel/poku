import type { AssertSnapshot } from '../@types/assert.js';
import type {
  SnapshotCore,
  SnapshotFailure,
  SnapshotWords,
} from '../@types/snapshot.js';
import { printLines } from '../parsers/snapshot-text.js';
import { createComparison } from './snapshot-comparison.js';
import { missingTestFile, unreadableFile } from './snapshot-failure.js';
import { openNamedStore } from './snapshot-store.js';

const words: SnapshotWords = {
  failureTitle: (name) => name,
  missing: (location) => `Missing in ${location}`,
  reused: () => 'Name already used in this run for another value',
  reusedAdvice: 'the first value, give each snapshot a name of its own',
  print: (text) => text,
};

const missingName: SnapshotFailure = {
  reason:
    'assert.snapshot needs a name that is unique in the test file, as in assert.snapshot(value, "users list")',
};

const print = ({ serialize }: SnapshotCore, value: unknown): string =>
  typeof value === 'string' && value.includes('\n')
    ? printLines(value)
    : serialize(value);

export const createSnapshot = (core: SnapshotCore): AssertSnapshot => {
  const { fail, check } = createComparison(core, words);

  return (value, name) => {
    if (typeof name !== 'string' || !name.trim()) return fail('', missingName);

    const store = openNamedStore(core);

    if (!store) return fail(name, missingTestFile);

    const { path, location, problem } = store;

    if (problem) return fail(name, unreadableFile(location, problem));

    const actual = print(core, value);
    const text = store.stored.get(name);

    check(store, { name, path, location }, actual, {
      isSame: actual === text,
      text,
    });
  };
};

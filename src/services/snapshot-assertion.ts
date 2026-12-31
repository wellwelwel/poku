import type { AssertSnapshot } from '../@types/assert.js';
import type {
  SnapshotCore,
  SnapshotFailure,
  SnapshotStore,
} from '../@types/snapshot.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { printLines } from '../parsers/snapshot-text.js';
import { findWriteRefusal } from './snapshot-access.js';
import {
  createFailureError,
  describeFailure,
  printAsText,
} from './snapshot-failure.js';
import { openStore } from './snapshot-store.js';
import { findTaken, keepTaken, noteTaken } from './snapshot-takes.js';

const missingName: SnapshotFailure = {
  reason:
    'assert.snapshot needs a name that is unique in the test file, as in assert.snapshot(value, "users list")',
};

const missingFile: SnapshotFailure = {
  reason:
    'No test file is running to keep it. Take it in a test file, not in a hook of the config file, and await what takes it',
};

const reusedName = (actual: string, expected: string): SnapshotFailure => ({
  reason: 'Name already used in this run for another value',
  values: {
    actual,
    expected,
    advice: 'the first value, give each snapshot a name of its own',
  },
});

const print = ({ serialize }: SnapshotCore, value: unknown): string =>
  typeof value === 'string' && value.includes('\n')
    ? printLines(value)
    : serialize(value);

const compare = (
  store: SnapshotStore,
  name: string,
  actual: string
): SnapshotFailure | undefined => {
  const { mode, location, stored } = store;
  const expected = stored.get(name);

  if (actual === expected) return;

  if (mode !== 'all' && expected !== undefined)
    return {
      reason: `Different from ${location}`,
      values: {
        actual,
        expected,
        advice: 'to replace it with the actual value, use --updateSnapshot',
      },
    };

  if (mode === 'none')
    return {
      reason: `Missing in ${location}, and CI does not write snapshots`,
      values: {
        actual,
        expected: 'nothing stored',
        advice: 'to write it, run the test outside CI and commit the file',
      },
    };

  const refusal = findWriteRefusal(store);

  if (refusal) return { reason: `Not written to ${location}: ${refusal}` };
};

export const createSnapshot = (core: SnapshotCore): AssertSnapshot => {
  const { processAssert, deferToCapture, stackStartFn } = core;

  const fail = (name: string, failure: SnapshotFailure): void =>
    printAsText(() =>
      processAssert(
        () => {
          throw createFailureError(failure, stackStartFn);
        },
        describeFailure(name, failure)
      )
    );

  const settle = (
    store: SnapshotStore,
    name: string,
    actual: string
  ): SnapshotFailure | undefined => {
    const firstValue = findTaken(store, name) ?? actual;

    if (firstValue !== actual) return reusedName(actual, firstValue);

    const capture = peekAssertionCapture();

    if (!capture) {
      keepTaken(store, name, actual);
      processAssert(() => {}, { message: name });
      return;
    }

    noteTaken(store, capture, name, actual);
    deferToCapture(capture, () => {
      const failure = settle(store, name, actual);

      try {
        if (failure) fail(name, failure);
      } catch {}
    });
  };

  return (value, name) => {
    if (typeof name !== 'string' || !name.trim()) return fail('', missingName);

    const store = openStore(core);

    if (!store) return fail(name, missingFile);
    if (store.problem)
      return fail(name, {
        reason: `${store.location} cannot be read: ${store.problem}`,
      });

    const actual = print(core, value);
    const isNew = findTaken(store, name) === undefined;
    const failure =
      (isNew && compare(store, name, actual)) || settle(store, name, actual);

    if (failure) fail(name, failure);
  };
};

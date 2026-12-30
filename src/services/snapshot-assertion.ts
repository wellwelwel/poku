import type {
  AssertSnapshot,
  ProcessAssertionOptions,
} from '../@types/assert.js';
import type {
  SnapshotCore,
  SnapshotFailure,
  SnapshotStore,
} from '../@types/snapshot.js';
import { serializeSnapshot } from '../parsers/snapshot-value.js';
import { findWriteRefusal } from './snapshot-access.js';
import { createFailureError, describeFailure } from './snapshot-failure.js';
import { openStore } from './snapshot-store.js';
import { findTaken, keepTaken } from './snapshot-takes.js';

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

const printValue = (value: unknown): string | SnapshotFailure => {
  try {
    return serializeSnapshot(value);
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
};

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

const take = (
  store: SnapshotStore,
  name: string,
  actual: string,
  onReusedName: (firstValue: string) => void
): SnapshotFailure | undefined => {
  const firstValue = findTaken(store, name);

  if (firstValue !== undefined && firstValue !== actual)
    return reusedName(actual, firstValue);

  const failure =
    firstValue === undefined ? compare(store, name, actual) : undefined;

  if (failure) return failure;

  keepTaken(store, name, actual, onReusedName);
};

export const createSnapshot = ({
  processAssert,
  peekInProcessFile,
  stackStartFn,
}: SnapshotCore): AssertSnapshot => {
  const report = (
    name: string,
    findFailure: () => SnapshotFailure | undefined
  ): void => {
    const options: ProcessAssertionOptions = { message: name };

    processAssert(() => {
      const failure = findFailure();

      if (!failure) return;

      Object.assign(options, describeFailure(name, failure));

      throw createFailureError(failure, stackStartFn);
    }, options);
  };

  const reportLater = (name: string, failure: SnapshotFailure): void => {
    try {
      report(name, () => failure);
    } catch {}
  };

  return (value, name) => {
    if (typeof name !== 'string' || !name.trim()) {
      report('', () => missingName);
      return;
    }

    report(name, () => {
      const store = openStore(peekInProcessFile());

      if (!store) return missingFile;
      if (store.problem)
        return { reason: `${store.location} cannot be read: ${store.problem}` };

      const actual = printValue(value);

      if (typeof actual !== 'string') return actual;

      return take(store, name, actual, (firstValue) =>
        reportLater(name, reusedName(actual, firstValue))
      );
    });
  };
};

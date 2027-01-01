import type {
  SnapshotCore,
  SnapshotFailure,
  SnapshotPlace,
  SnapshotStore,
  SnapshotWords,
  StoredText,
} from '../@types/snapshot.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { findWriteRefusal } from './snapshot-access.js';
import {
  createFailureError,
  describeFailure,
  printAsText,
} from './snapshot-failure.js';
import { findTaken, keepTaken, noteTaken } from './snapshot-takes.js';

const compareWithStored = (
  { mode, owner }: SnapshotStore,
  { path, location }: SnapshotPlace,
  actual: string,
  { isSame, text }: StoredText,
  { missing, print }: SnapshotWords
): SnapshotFailure | undefined => {
  if (isSame) return;

  if (mode !== 'all' && text !== undefined)
    return {
      reason: `Different from ${location}`,
      values: {
        actual: print(actual),
        expected: print(text),
        advice: 'to replace it with the actual value, use --updateSnapshot',
      },
    };

  if (mode === 'none')
    return {
      reason: `${missing(location)}, and CI does not write snapshots`,
      values: {
        actual: print(actual),
        expected: 'nothing stored',
        advice: 'to write it, run the test outside CI and commit the file',
      },
    };

  const refusal = findWriteRefusal(path, owner);

  if (refusal) return { reason: `Not written to ${location}: ${refusal}` };
};

const compareWithFirst = (
  name: string,
  actual: string,
  first: string,
  { reused, reusedAdvice, print }: SnapshotWords
): SnapshotFailure | undefined => {
  if (actual === first) return;

  return {
    reason: reused(name),
    values: {
      actual: print(actual),
      expected: print(first),
      advice: reusedAdvice,
    },
  };
};

export const createComparison = (core: SnapshotCore, words: SnapshotWords) => {
  const { processAssert, deferToCapture, stackStartFn } = core;

  const fail = (name: string, failure: SnapshotFailure): void =>
    printAsText(() =>
      processAssert(
        () => {
          throw createFailureError(failure, stackStartFn);
        },
        describeFailure(words.failureTitle(name), failure)
      )
    );

  const settle = (
    store: SnapshotStore,
    place: SnapshotPlace,
    actual: string,
    stored: StoredText
  ): SnapshotFailure | undefined => {
    const { name } = place;
    const { isSame, text } = stored;
    const take = findTaken(store, name);
    const first = take && (take.unsaved ?? (isSame ? actual : text));
    const failure =
      first === undefined
        ? compareWithStored(store, place, actual, stored, words)
        : compareWithFirst(name, actual, first, words);

    if (failure) return failure;

    const unsaved = isSame ? undefined : actual;
    const capture = peekAssertionCapture();

    if (!capture) {
      keepTaken(store, name, unsaved);
      processAssert(() => {}, { message: name });
      return;
    }

    noteTaken(store, capture, name, unsaved);
    deferToCapture(capture, () => {
      const lateFailure = settle(store, place, actual, stored);

      try {
        if (lateFailure) fail(name, lateFailure);
      } catch {}
    });
  };

  const check = (
    store: SnapshotStore,
    place: SnapshotPlace,
    actual: string,
    stored: StoredText
  ): void => {
    const failure = settle(store, place, actual, stored);

    if (failure) fail(place.name, failure);
  };

  return { fail, check };
};

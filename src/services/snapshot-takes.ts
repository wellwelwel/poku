import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import type { RetryScope } from '../@types/retry.js';
import type {
  HeldSnapshotTake,
  SnapshotStore,
  SnapshotTake,
} from '../@types/snapshot.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { findRetry, isWithin, retries } from '../configs/retry.js';
import { saveIfClosed } from './snapshot-lifecycle.js';

const forgetAttempt = ({ taken }: SnapshotStore, scope: RetryScope): void => {
  for (const [name, { holders }] of taken) {
    for (const holder of holders)
      if (isWithin(holder, scope)) holders.delete(holder);

    if (holders.size === 0) taken.delete(name);
  }
};

const watchAttempts = (store: SnapshotStore, scope: RetryScope): void => {
  const watcher = Object.getOwnPropertyDescriptor(scope, 'attempt')?.set;
  let { attempt } = scope;

  store.watched.add(scope);

  Object.defineProperty(scope, 'attempt', {
    configurable: true,
    enumerable: true,
    get: () => attempt,
    set: (nextAttempt: RetryScope['attempt']) => {
      attempt = nextAttempt;

      watcher?.(nextAttempt);
      if (nextAttempt) forgetAttempt(store, scope);
    },
  });
};

const watchRetries = (
  store: SnapshotStore,
  innermost: RetryScope | undefined
): void => {
  let scope = innermost;

  while (scope) {
    if (!store.watched.has(scope)) watchAttempts(store, scope);

    scope = findRetry(scope.parent);
  }
};

export const findTaken = (
  { taken, captured }: SnapshotStore,
  name: string
): SnapshotTake | undefined => {
  let capture = peekAssertionCapture();

  while (capture) {
    const take = capture.closed ? undefined : captured.get(capture)?.get(name);

    if (take) return take;

    capture = capture.parent;
  }

  return taken.get(name);
};

export const noteTaken = (
  { captured }: SnapshotStore,
  capture: AssertionCaptureState,
  name: string,
  unsaved: string | undefined
): void => {
  const takes = captured.get(capture) ?? new Map<string, SnapshotTake>();

  captured.set(capture, takes.set(name, { unsaved }));
};

const startTake = (unsaved: string | undefined): HeldSnapshotTake => ({
  unsaved,
  holders: new Set(),
});

export const keepTaken = (
  store: SnapshotStore,
  name: string,
  unsaved: string | undefined
): void => {
  const { taken } = store;
  const holder = findRetry(retries.tracker?.storage.getStore());
  const knownTake = taken.get(name) ?? startTake(unsaved);
  const take = knownTake.unsaved === unsaved ? knownTake : startTake(unsaved);

  watchRetries(store, holder);
  take.holders.add(holder);
  taken.set(name, take);
  saveIfClosed(store);
};

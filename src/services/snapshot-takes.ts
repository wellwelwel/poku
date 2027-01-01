import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import type { RetryScope } from '../@types/retry.js';
import type { SnapshotStore } from '../@types/snapshot.js';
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
): string | undefined => {
  let capture = peekAssertionCapture();

  while (capture) {
    const value = capture.closed ? undefined : captured.get(capture)?.get(name);

    if (value !== undefined) return value;

    capture = capture.parent;
  }

  return taken.get(name)?.value;
};

export const noteTaken = (
  { captured }: SnapshotStore,
  capture: AssertionCaptureState,
  name: string,
  value: string
): void => {
  const values = captured.get(capture) ?? new Map<string, string>();

  captured.set(capture, values.set(name, value));
};

export const keepTaken = (
  store: SnapshotStore,
  name: string,
  value: string
): void => {
  const { taken } = store;
  const holder = findRetry(retries.tracker?.storage.getStore());
  const take = taken.get(name) ?? { value, holders: new Set() };

  watchRetries(store, holder);
  take.holders.add(holder);
  taken.set(name, take);
  saveIfClosed(store);
};

import type { RetryScope } from '../@types/retry.js';
import type { SnapshotStore } from '../@types/snapshot.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { isWithin, retries } from '../configs/retry.js';
import { saveIfClosed } from './snapshot-store.js';

const forgetAttempt = ({ taken }: SnapshotStore, scope: RetryScope): void => {
  for (const [name, { holders }] of taken) {
    for (const holder of holders)
      if (isWithin(holder, scope)) holders.delete(holder);

    if (holders.size === 0) taken.delete(name);
  }
};

const watchAttempts = (store: SnapshotStore, scope: RetryScope): void => {
  let { attempt } = scope;

  store.attempted.add(scope);

  Object.defineProperty(scope, 'attempt', {
    configurable: true,
    enumerable: true,
    get: () => attempt,
    set: (nextAttempt: RetryScope['attempt']) => {
      attempt = nextAttempt;

      if (nextAttempt) forgetAttempt(store, scope);
    },
  });
};

const findHolder = (store: SnapshotStore): RetryScope | undefined => {
  let holder: RetryScope | undefined;
  let scope = retries.tracker?.storage.getStore();

  while (scope) {
    if (scope.attempt) {
      holder ??= scope;

      if (!store.attempted.has(scope)) watchAttempts(store, scope);
    }

    scope = scope.parent;
  }

  return holder;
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

export const keepTaken = (
  store: SnapshotStore,
  name: string,
  value: string,
  onReusedName: (firstValue: string) => void
): void => {
  const { taken, captured } = store;
  const capture = peekAssertionCapture();

  if (!capture) {
    const holder = findHolder(store);
    const take = taken.get(name) ?? { value, holders: new Set() };

    take.holders.add(holder);
    taken.set(name, take);
    saveIfClosed(store);

    return;
  }

  const values = captured.get(capture) ?? new Map<string, string>();

  if (values.has(name)) return;

  captured.set(capture, values.set(name, value));
  capture.reports.push(() => {
    const firstValue = findTaken(store, name) ?? value;

    if (firstValue === value) keepTaken(store, name, value, onReusedName);
    else onReusedName(firstValue);
  });
};

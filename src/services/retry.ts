import type { RetryScope, RetryTracker } from '../@types/retry.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { retries } from '../configs/retry.js';

export const trackRetries = (): RetryTracker => {
  retries.tracker ??= {
    storage: new AsyncLocalStorage(),
    openScopes: new Set(),
  };

  return retries.tracker;
};

export const openRetryScope = ({
  storage,
  openScopes,
}: RetryTracker): RetryScope => {
  const scope: RetryScope = { parent: storage.getStore(), attempt: undefined };

  openScopes.add(scope);

  return scope;
};

export const closeRetryScope = (
  { storage, openScopes }: RetryTracker,
  scope: RetryScope
): void => {
  openScopes.delete(scope);

  if (openScopes.size > 0) return;

  storage.disable();
  retries.tracker = undefined;
};

export const createScopedRunner =
  <Arguments extends unknown[]>(
    run: (...runArguments: Arguments) => Promise<void>
  ) =>
  async (...runArguments: Arguments): Promise<void> => {
    const tracker = trackRetries();
    const scope = openRetryScope(tracker);

    try {
      await tracker.storage.run(scope, run, ...runArguments);
    } finally {
      closeRetryScope(tracker, scope);
    }
  };

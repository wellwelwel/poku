import type {
  RetryAdoption,
  RetryAttempts,
  RetryScope,
  RetryTracker,
} from '../@types/retry.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import process from 'node:process';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../configs/in-process-file.js';
import { findLatestRetry, findOpenScope, retries } from '../configs/retry.js';

const failReruns = ({ pendingReruns }: RetryTracker): void => {
  if (pendingReruns.size === 0) return;

  pendingReruns.clear();
  process.exitCode = 1;
};

export const failPendingReruns = (): void => {
  if (retries.tracker) failReruns(retries.tracker);
};

export const trackRetries = (): RetryTracker => {
  if (retries.tracker) return retries.tracker;

  const tracker: RetryTracker = {
    storage: new AsyncLocalStorage(),
    openScopes: new Set(),
    pendingReruns: new Map(),
    onExit: failPendingReruns,
  };

  retries.tracker = tracker;
  process.once('exit', tracker.onExit);

  return tracker;
};

export const openRetryScope = ({
  storage,
  openScopes,
}: RetryTracker): RetryScope => {
  const scope: RetryScope = {
    parent: storage.getStore(),
    attempt: undefined,
    adoption: undefined,
  };

  openScopes.add(scope);

  return scope;
};

export const closeRetryScope = (
  tracker: RetryTracker,
  scope: RetryScope
): void => {
  const { storage, openScopes, onExit } = tracker;

  openScopes.delete(scope);

  if (openScopes.size > 0) return;

  failReruns(tracker);
  process.removeListener('exit', onExit);
  storage.disable();

  if (retries.tracker === tracker) retries.tracker = undefined;
  if (inProcessFiles.length > 0) peekInProcessFile()?.hold();
};

const hasRepeated = (attempts: RetryAttempts): boolean =>
  [...attempts].some(
    ([{ attempt }, lastAttempt]) => attempt && attempt !== lastAttempt
  );

const adoptScope = (
  tracker: RetryTracker,
  scope: RetryScope,
  signature: string
): void => {
  const retry = findLatestRetry(tracker, scope.parent);

  if (!retry) return;

  const { pendingReruns } = tracker;
  const attempts = pendingReruns.get(signature);

  scope.adoption = {
    retry,
    signature,
    failures: 0,
    rerunOf: attempts && hasRepeated(attempts) ? attempts : undefined,
  };
};

const confirmRerun = (
  { pendingReruns }: RetryTracker,
  { signature, rerunOf }: RetryAdoption
): void => {
  if (pendingReruns.get(signature) === rerunOf) pendingReruns.delete(signature);
};

export const createScopedRunner =
  <Arguments extends unknown[]>(
    run: (...runArguments: Arguments) => Promise<void>
  ) =>
  async (...runArguments: Arguments): Promise<void> => {
    const tracker = trackRetries();
    const scope = openRetryScope(tracker);

    if (!findOpenScope(tracker, scope.parent))
      adoptScope(tracker, scope, runArguments.join('\n'));

    try {
      await tracker.storage.run(scope, run, ...runArguments);

      if (scope.adoption) confirmRerun(tracker, scope.adoption);
    } finally {
      closeRetryScope(tracker, scope);
    }
  };

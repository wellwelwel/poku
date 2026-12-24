import type {
  RetryAttempt,
  RetryScope,
  RetryTracker,
} from '../@types/retry.js';
import { peekAssertionCapture } from './assertion-capture.js';
import { getSharedState } from './shared-state.js';

export const retries = getSharedState<{
  tracker: RetryTracker | undefined;
}>('retries', {
  tracker: undefined,
});

const findScope = (
  origin: RetryScope | undefined,
  matches: (scope: RetryScope) => boolean
): RetryScope | undefined => {
  let scope = origin;

  while (scope && !matches(scope)) scope = scope.parent;

  return scope;
};

const findAttempt = (
  origin: RetryScope | undefined
): RetryAttempt | undefined =>
  findScope(origin, ({ attempt }) => attempt !== undefined)?.attempt;

const isWithin = (
  origin: RetryScope,
  ancestor: RetryScope | undefined
): boolean => findScope(origin, (scope) => scope === ancestor) === ancestor;

const findLatestAttempt = (
  { openScopes }: RetryTracker,
  ancestor: RetryScope | undefined
): RetryAttempt | undefined =>
  [...openScopes]
    .reverse()
    .find((scope) => scope.attempt && isWithin(scope, ancestor))?.attempt;

const failAttempt = (attempt: RetryAttempt | undefined): boolean => {
  if (!attempt) return false;

  attempt.failed = true;

  return true;
};

export const peekRetryAttempt = (): RetryAttempt | undefined => {
  const { tracker } = retries;

  if (!tracker || peekAssertionCapture()) return undefined;

  return findAttempt(tracker.storage.getStore());
};

export const failCurrentRetry = (): boolean => failAttempt(peekRetryAttempt());

export const failClosestRetry = (
  origin = retries.tracker?.storage.getStore()
): boolean => {
  const { tracker } = retries;

  if (!tracker || peekAssertionCapture()) return false;

  const openScope = findScope(origin, (scope) => tracker.openScopes.has(scope));

  return failAttempt(
    findLatestAttempt(tracker, openScope) ?? findAttempt(openScope)
  );
};

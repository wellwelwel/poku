import type {
  RetryAdoption,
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

export const findRetry = (
  origin: RetryScope | undefined
): RetryScope | undefined =>
  findScope(origin, ({ attempt }) => attempt !== undefined);

const findAdoption = (
  origin: RetryScope | undefined
): RetryAdoption | undefined =>
  findScope(origin, ({ adoption }) => adoption !== undefined)?.adoption;

export const findOpenScope = (
  { openScopes }: RetryTracker,
  origin: RetryScope | undefined
): RetryScope | undefined =>
  findScope(origin, (scope) => openScopes.has(scope));

export const isWithin = (
  origin: RetryScope | undefined,
  ancestor: RetryScope | undefined
): boolean => findScope(origin, (scope) => scope === ancestor) === ancestor;

export const findLatestRetry = (
  tracker: RetryTracker,
  origin: RetryScope | undefined
): RetryScope | undefined => {
  const openScope = findOpenScope(tracker, origin);

  return [...tracker.openScopes]
    .reverse()
    .find((scope) => scope.attempt && isWithin(scope, openScope));
};

const failAttempt = (attempt: RetryAttempt | undefined): boolean => {
  if (!attempt) return false;

  attempt.failed = true;

  return true;
};

const failAdoption = (
  { openScopes, pendingReruns }: RetryTracker,
  adoption: RetryAdoption | undefined
): boolean => {
  if (!adoption || !failAttempt(findRetry(adoption.retry)?.attempt))
    return false;

  adoption.failures++;
  pendingReruns.set(
    adoption.signature,
    new Map([...openScopes].map((scope) => [scope, scope.attempt]))
  );

  return true;
};

const peekRetryScope = (): RetryScope | undefined =>
  peekAssertionCapture() ? undefined : retries.tracker?.storage.getStore();

export const insideRetryScope = (
  scope: RetryScope | undefined,
  callback: () => void
): void => {
  if (scope && retries.tracker) retries.tracker.storage.run(scope, callback);
  else callback();
};

export const peekRetryAttempt = (): RetryAttempt | undefined => {
  if (!retries.tracker) return undefined;

  return findRetry(peekRetryScope())?.attempt;
};

export const peekFailureCounter = ():
  | RetryAttempt
  | RetryAdoption
  | undefined => {
  const scope = peekRetryScope();

  return findRetry(scope)?.attempt ?? findAdoption(scope);
};

export const failCurrentRetry = (): boolean => {
  if (!retries.tracker) return false;

  const scope = peekRetryScope();

  return (
    failAttempt(findRetry(scope)?.attempt) ||
    failAdoption(retries.tracker, findAdoption(scope))
  );
};

export const keepRetryFailure = (): boolean => {
  if (!retries.tracker) return false;

  const retry = findRetry(peekRetryScope());

  if (!retry) return false;

  retry.unrecovered = true;

  return true;
};

export const hasPendingFailure = ({
  openScopes,
  pendingReruns,
}: RetryTracker): boolean =>
  pendingReruns.size > 0 ||
  [...openScopes].some(({ unrecovered }) => unrecovered);

export const failLatestRetry = (
  origin = retries.tracker?.storage.getStore()
): boolean => {
  const { tracker } = retries;

  if (!tracker || peekAssertionCapture()) return false;

  return failAttempt(findLatestRetry(tracker, origin)?.attempt);
};

export const failBlockBeside = (testScope: RetryScope | undefined): boolean => {
  const { tracker } = retries;

  if (!tracker) return false;

  const block = findOpenScope(tracker, tracker.storage.getStore());

  if (isWithin(block, testScope) || isWithin(testScope, block)) return false;

  failAttempt(block?.attempt);

  return true;
};

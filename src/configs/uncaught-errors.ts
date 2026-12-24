import { getSharedState } from './shared-state.js';

export const uncaughtErrors = getSharedState<{
  count: number;
  latest: unknown;
}>('uncaughtErrors', {
  count: 0,
  latest: undefined,
});

export const recordUncaughtError = (error: unknown): void => {
  uncaughtErrors.count++;
  uncaughtErrors.latest = error;
};

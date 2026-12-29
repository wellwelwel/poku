import type { AssertionError } from 'node:assert';
import { getSharedState } from './shared-state.js';

export const reported = getSharedState<{
  assertions: WeakSet<AssertionError> | undefined;
}>('reportedAssertions', {
  assertions: undefined,
});

export const markAsReported = (error: AssertionError): boolean => {
  reported.assertions ??= new WeakSet();

  if (reported.assertions.has(error)) return false;

  reported.assertions.add(error);

  return true;
};

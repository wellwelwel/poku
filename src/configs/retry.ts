import type { RetryContext } from '../@types/retry.js';
import { peekAssertionCapture } from './assertion-capture.js';
import { getSharedState } from './shared-state.js';

export const retryContext = getSharedState<{
  stack: RetryContext[] | null;
}>('retryContext', {
  stack: null,
});

export const peekRetryContext = (): RetryContext | undefined => {
  const { stack } = retryContext;

  if (!stack || peekAssertionCapture()) return undefined;

  return stack[stack.length - 1];
};

export const failCurrentRetry = (): boolean => {
  const context = peekRetryContext();

  if (!context) return false;

  context.failed = true;

  return true;
};

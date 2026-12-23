import type { RetryConfig, RetryContext } from '../../@types/retry.js';
import { peekAssertionCapture } from '../../configs/assertion-capture.js';
import { errorHoist, GLOBAL } from '../../configs/poku.js';
import { retryContext } from '../../configs/retry.js';
import {
  captureAssertions,
  failCurrentScope,
} from '../../services/assertion-capture.js';
import { sleep } from './wait-for.js';

const retryInsideCapture = async (
  attempts: number,
  delay: number,
  callback: () => unknown | Promise<unknown>
): Promise<void> => {
  let lastFailure: unknown;
  let lastError: unknown;
  let hasError = false;

  const runAttempt = async () => {
    try {
      await callback();
    } catch (error) {
      lastError = error;
      hasError = true;
      throw error;
    }
  };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    GLOBAL.reporter.onRetryStart({ attempt, total: attempts });

    const captured = await captureAssertions(runAttempt);
    const success = captured.status === 'passed';

    if (success || attempt === attempts) captured.report();
    GLOBAL.reporter.onRetryEnd({ attempt, total: attempts, success });

    if (success) return;

    lastFailure = captured.error;

    if (attempt < attempts && delay > 0) await sleep(delay);
  }

  failCurrentScope(lastFailure);

  if (hasError) throw lastError;
};

export const retry = async (
  config: number | RetryConfig,
  callback: () => unknown | Promise<unknown>
) => {
  const attempts = typeof config === 'number' ? config : config.attempts;
  const delay = typeof config === 'number' ? 0 : (config.delay ?? 0);

  if (peekAssertionCapture())
    return retryInsideCapture(attempts, delay, callback);

  if (!retryContext.stack) retryContext.stack = [];

  const stack = retryContext.stack;

  let lastError: unknown;
  let hasError = false;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const context: RetryContext = {
      attempts,
      currentAttempt: attempt,
      delay,
      failed: false,
      hoisted: false,
      failures: 0,
    };

    stack.push(context);
    GLOBAL.reporter.onRetryStart({ attempt, total: attempts });

    try {
      const result = callback();

      if (result instanceof Promise) await result;
      if (!context.failed) {
        stack.pop();
        GLOBAL.reporter.onRetryEnd({
          attempt,
          total: attempts,
          success: true,
        });

        if (stack.length === 0) retryContext.stack = null;
        return;
      }
    } catch (error) {
      lastError = error;
      hasError = true;
    }

    stack.pop();
    if (context.hoisted && attempt < attempts) errorHoist.failed = false;
    GLOBAL.reporter.onRetryEnd({ attempt, total: attempts, success: false });

    if (attempt < attempts && delay > 0) await sleep(delay);
  }

  if (stack.length === 0) retryContext.stack = null;
  process.exitCode = 1;

  if (hasError) throw lastError;
};

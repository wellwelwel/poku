import type { RetryAttempt, RetryConfig } from '../../@types/retry.js';
import process from 'node:process';
import { peekAssertionCapture } from '../../configs/assertion-capture.js';
import { inProcessFiles, trackBlock } from '../../configs/in-process-file.js';
import { GLOBAL } from '../../configs/poku.js';
import { captureAssertions } from '../../services/assertion-capture.js';
import { failCurrentScope, hoistError } from '../../services/failures.js';
import {
  closeRetryScope,
  openRetryScope,
  trackRetries,
} from '../../services/retry.js';
import { sleep } from './wait-for.js';

const retryInsideCapture = async (
  attempts: number,
  delay: number,
  callback: () => unknown | Promise<unknown>
): Promise<void> => {
  let lastFailure: unknown;
  let hasError = false;

  const runAttempt = async () => {
    try {
      await callback();
    } catch (error) {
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

  if (hasError) throw lastFailure;
};

export const retry = async (
  config: number | RetryConfig,
  callback: () => unknown | Promise<unknown>
) => {
  const attempts = typeof config === 'number' ? config : config.attempts;
  const delay = typeof config === 'number' ? 0 : (config.delay ?? 0);

  if (peekAssertionCapture()) {
    const block = retryInsideCapture(attempts, delay, callback);

    return inProcessFiles.length > 0 ? trackBlock(block) : block;
  }

  const tracker = trackRetries();
  const scope = openRetryScope(tracker);

  let lastError: unknown;
  let hasError = false;

  try {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const currentAttempt: RetryAttempt = {
        failed: false,
        hoisted: false,
        failures: 0,
      };

      let success = false;

      scope.attempt = currentAttempt;
      GLOBAL.reporter.onRetryStart({ attempt, total: attempts });

      try {
        const result = tracker.storage.run(scope, callback);

        if (result instanceof Promise) await result;

        success = !currentAttempt.failed;
      } catch (error) {
        lastError = error;
        hasError = true;
      }

      scope.attempt = undefined;

      if (currentAttempt.hoisted && attempt === attempts) hoistError();
      GLOBAL.reporter.onRetryEnd({ attempt, total: attempts, success });

      if (success) return;
      if (attempt < attempts && delay > 0) await sleep(delay);
    }
  } finally {
    closeRetryScope(tracker, scope);
  }

  process.exitCode = 1;

  if (hasError) throw lastError;
};

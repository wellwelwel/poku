import type { AssertionCaptureState } from '../../@types/assertion-capture.js';
import type { ErrorHoist } from '../../@types/error-hoist.js';
import type { It, TestRun, TestScope } from '../../@types/it.js';
import type { ScopeHook } from '../../@types/plugin.js';
import type { TestCb } from '../../@types/poku.js';
import type { UncaughtErrorListener } from '../../@types/uncaught-errors.js';
import process from 'node:process';
import {
  assertionCapture,
  peekOriginCapture,
} from '../../configs/assertion-capture.js';
import { each } from '../../configs/each.js';
import {
  errorHoist,
  isInsideDescribe,
  peekErrorHoist,
} from '../../configs/error-hoist.js';
import {
  inProcessFiles,
  peekInProcessFile,
  trackBlock,
} from '../../configs/in-process-file.js';
import { indentation } from '../../configs/indentation.js';
import { GLOBAL } from '../../configs/poku.js';
import {
  failBlockBeside,
  failCurrentRetry,
  failLatestRetry,
  insideRetryScope,
  peekRetryAttempt,
  retries,
} from '../../configs/retry.js';
import { uncaughtErrors } from '../../configs/uncaught-errors.js';
import { hasOnly } from '../../parsers/get-arg.js';
import { getCallback, getTitle } from '../../parsers/get-test-args.js';
import { hrtimeToMs } from '../../parsers/time.js';
import { reportFailureReason } from '../../services/failure-reason.js';
import { failCurrentScope } from '../../services/failures.js';
import { createScopedRunner } from '../../services/retry.js';
import {
  addUncaughtErrorListener,
  removeUncaughtErrorListener,
} from '../../services/uncaught-errors.js';
import { createOnlyIt, skip, todo } from './modifiers.js';

const SCOPE_HOOKS_KEY = Symbol.for('@pokujs/poku.test-scope-hooks');
const globalScope: Record<symbol, ScopeHook | undefined> = globalThis;

const recordFailure = (test: TestRun, error: unknown): void => {
  failCurrentScope(error);

  if (peekRetryAttempt()) return;

  test.success = false;
  reportFailureReason(error);
};

const createUncaughtErrorListener = (
  test: TestRun,
  originCapture: AssertionCaptureState | undefined
): UncaughtErrorListener => {
  const retryScope = retries.tracker?.storage.getStore();

  const onUncaughtError = (error: unknown): void => {
    if (peekInProcessFile()?.restoreOuterListener(onUncaughtError)) return;

    if (originCapture && !peekOriginCapture()) {
      reportFailureReason(error);
      return;
    }

    if (failBlockBeside(retryScope) || failLatestRetry(retryScope)) return;

    insideRetryScope(retryScope, () => recordFailure(test, error));
  };

  return onUncaughtError;
};

const runInsideScope = async (
  hooks: ScopeHook,
  test: TestRun,
  callback: TestCb
): Promise<void> => {
  try {
    await hooks.runScoped(hooks.createHolder(), (parameters) =>
      itBase(callback, undefined, { test, parameters })
    );
  } catch (error) {
    if (test.hookFailed) throw error;

    recordFailure(test, error);
  }
};

export const itBase = async (
  titleOrCallback: string | TestCb,
  callback?: TestCb,
  scope?: TestScope
): Promise<void> => {
  const title = getTitle(titleOrCallback);
  const hasTitle = typeof title === 'string';
  const testCallback = getCallback(hasTitle ? callback : titleOrCallback)!;
  const hooks = scope ? undefined : globalScope[SCOPE_HOOKS_KEY];
  const test = scope?.test ?? { success: true, duration: 0, hookFailed: false };

  if (!scope) GLOBAL.reporter.onItStart({ title });
  if (hasTitle) indentation.itDepth++;

  try {
    if (hooks) await runInsideScope(hooks, test, testCallback);
    else {
      try {
        if (typeof each.before.cb === 'function') {
          const beforeResult = each.before.cb();

          if (beforeResult instanceof Promise) await beforeResult;
        }

        const originCapture = assertionCapture.storage && peekOriginCapture();

        let scopeHoist: ErrorHoist = errorHoist;
        let insideDescribe = errorHoist.depth > 0;
        let onUncaughtError: UncaughtErrorListener | undefined;

        if (originCapture) {
          scopeHoist = peekErrorHoist();
          insideDescribe = isInsideDescribe();
        }

        if (insideDescribe) scopeHoist.failed = false;
        else {
          onUncaughtError = createUncaughtErrorListener(test, originCapture);
          addUncaughtErrorListener(onUncaughtError);
        }

        const initialUncaughtErrors = uncaughtErrors.count;
        const start = process.hrtime();

        try {
          const result = testCallback(scope?.parameters);

          if (result instanceof Promise) await result;
        } catch (error) {
          recordFailure(test, error);
        } finally {
          test.duration = hrtimeToMs(process.hrtime(start));

          if (originCapture && uncaughtErrors.count !== initialUncaughtErrors) {
            failCurrentScope(uncaughtErrors.latest);
            test.success = false;
          }

          if (onUncaughtError) removeUncaughtErrorListener(onUncaughtError);
          else if (scopeHoist.failed) {
            if (!peekRetryAttempt()) test.success = false;

            failCurrentRetry();
            scopeHoist.failed = false;
          }
        }
      } finally {
        if (typeof each.after.cb === 'function') {
          const afterResult = each.after.cb();

          if (afterResult instanceof Promise) await afterResult;
        }
      }
    }
  } catch (error) {
    test.hookFailed = true;

    throw error;
  } finally {
    if (hasTitle) indentation.itDepth--;
  }

  if (!title) return;

  const { duration, success } = test;

  GLOBAL.reporter.onItEnd({ title, duration, success });
};

const runScopedTest = createScopedRunner(itBase);

const selectTestRunner = () => (retries.tracker ? runScopedTest : itBase);

const itCore: It = async (
  titleOrCallback: string | TestCb,
  callback?: TestCb
) => {
  if (typeof titleOrCallback === 'string') {
    if (
      GLOBAL.configs.testNamePattern &&
      !GLOBAL.configs.testNamePattern.test(titleOrCallback)
    )
      return;

    if (GLOBAL.configs.testSkipPattern?.test(titleOrCallback)) return;
  }

  if (hasOnly && !GLOBAL.runAsOnly) return;

  const run = retries.tracker ? runScopedTest : itBase;

  let block: Promise<void> | undefined;

  if (typeof titleOrCallback === 'string' && callback)
    block = run(titleOrCallback, callback);
  else if (typeof titleOrCallback === 'function') block = run(titleOrCallback);

  return block && inProcessFiles.length > 0 ? trackBlock(block) : block;
};

export const it = Object.assign(itCore, {
  todo,
  skip,
  only: createOnlyIt(selectTestRunner),
});

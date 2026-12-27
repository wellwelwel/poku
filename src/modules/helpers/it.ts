import type { ErrorHoist } from '../../@types/error-hoist.js';
import type { It } from '../../@types/it.js';
import type { ScopeHook } from '../../@types/plugin.js';
import type { TestCb } from '../../@types/poku.js';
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
import { failCurrentScope } from '../../services/failures.js';
import { reportNativeError } from '../../services/hold-back.js';
import { createScopedRunner } from '../../services/retry.js';
import {
  addUncaughtErrorListener,
  removeUncaughtErrorListener,
} from '../../services/uncaught-errors.js';
import { createOnlyIt, skip, todo } from './modifiers.js';

const SCOPE_HOOKS_KEY = Symbol.for('@pokujs/poku.test-scope-hooks');
const globalScope: Record<symbol, ScopeHook | undefined> = globalThis;

export const itBase = async (
  titleOrCallback: string | TestCb,
  callback?: TestCb
): Promise<void> => {
  let increasedDepth = false;

  try {
    const title = getTitle(titleOrCallback);
    const hasTitle = typeof title === 'string';
    const testCallback = getCallback(hasTitle ? callback : titleOrCallback);

    let success = true;
    let hookFailed = false;
    let duration = 0;

    GLOBAL.reporter.onItStart({ title });

    if (hasTitle) {
      indentation.itDepth++;
      increasedDepth = true;
    }

    const hooks = globalScope[SCOPE_HOOKS_KEY];

    const recordFailure = (error: unknown): void => {
      failCurrentScope(error);

      if (peekRetryAttempt()) return;

      success = false;
      reportNativeError(error);
    };

    const runHook = (hook: () => unknown): unknown => {
      const fail = (error: unknown): never => {
        hookFailed = true;
        throw error;
      };

      try {
        const result = hook();

        return result instanceof Promise ? result.catch(fail) : result;
      } catch (error) {
        return fail(error);
      }
    };

    const reportResult = (): void => {
      if (!title) return;

      indentation.itDepth--;
      increasedDepth = false;
      GLOBAL.reporter.onItEnd({ title, duration, success });
    };

    const runWithOptionalScope = async (
      run: (parameters?: Record<string, unknown>) => Promise<void>
    ): Promise<void> => {
      if (hooks) await hooks.runScoped(hooks.createHolder(), run);
      else await run();
    };

    try {
      await runWithOptionalScope(async (parameters) => {
        try {
          if (typeof each.before.cb === 'function') {
            const beforeResult = runHook(each.before.cb);

            if (beforeResult instanceof Promise) await beforeResult;
          }

          const originCapture = assertionCapture.storage && peekOriginCapture();
          const testScope = retries.tracker?.storage.getStore();

          const onUncaughtError = (error: unknown): void => {
            if (peekInProcessFile()?.restoreOuterListener(onUncaughtError))
              return;

            if (originCapture && !peekOriginCapture()) {
              reportNativeError(error);
              return;
            }

            if (failBlockBeside(testScope) || failLatestRetry(testScope))
              return;

            insideRetryScope(testScope, () => recordFailure(error));
          };

          let scopeHoist: ErrorHoist = errorHoist;
          let insideDescribe = errorHoist.depth > 0;

          if (originCapture) {
            scopeHoist = peekErrorHoist();
            insideDescribe = isInsideDescribe();
          }

          if (insideDescribe) scopeHoist.failed = false;
          else addUncaughtErrorListener(onUncaughtError);

          const initialUncaughtErrors = uncaughtErrors.count;
          const start = process.hrtime();

          try {
            const result = testCallback!(parameters);

            if (result instanceof Promise) await result;
          } catch (error) {
            recordFailure(error);
          } finally {
            duration = hrtimeToMs(process.hrtime(start));

            if (
              originCapture &&
              uncaughtErrors.count !== initialUncaughtErrors
            ) {
              failCurrentScope(uncaughtErrors.latest);
              success = false;
            }

            if (!insideDescribe) removeUncaughtErrorListener(onUncaughtError);
            else if (scopeHoist.failed) {
              if (!peekRetryAttempt()) success = false;

              failCurrentRetry();
              scopeHoist.failed = false;
            }
          }
        } finally {
          if (typeof each.after.cb === 'function') {
            const afterResult = runHook(each.after.cb);

            if (afterResult instanceof Promise) await afterResult;
          }
        }

        if (!hooks) reportResult();
      });
    } catch (error) {
      if (hookFailed) throw error;

      recordFailure(error);
    }

    if (hooks) reportResult();
  } catch (error) {
    if (increasedDepth) indentation.itDepth--;

    throw error;
  }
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

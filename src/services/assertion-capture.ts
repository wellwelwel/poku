import type {
  AssertionCaptureContext,
  AssertionCaptureResult,
  AssertionCaptureState,
} from '../@types/assertion-capture.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  assertionCapture,
  deferToCapture,
  peekAssertionCapture,
} from '../configs/assertion-capture.js';
import { GLOBAL, initialReporter } from '../configs/poku.js';

const holdBack = (report: () => void): void => {
  const capture = peekAssertionCapture();

  if (capture) deferToCapture(capture, () => holdBack(report));
  else report();
};

const heldBackReporter = (reporter: ReturnType<ReporterPlugin>) =>
  new Proxy(
    { ...initialReporter },
    {
      get:
        (_, event) =>
        (...eventArguments: unknown[]) =>
          holdBack(() =>
            Reflect.apply(
              Reflect.get(reporter, event),
              reporter,
              eventArguments
            )
          ),
    }
  );

export const holdBackInsideCaptures = (
  reporter: ReturnType<ReporterPlugin>
): ReturnType<ReporterPlugin> =>
  peekAssertionCapture() ? heldBackReporter(reporter) : reporter;

const holdBackGlobalReporter = () => {
  let { reporter } = GLOBAL;

  Object.defineProperty(GLOBAL, 'reporter', {
    configurable: true,
    enumerable: true,
    get: () => holdBackInsideCaptures(reporter),
    set: (value: ReturnType<ReporterPlugin>) => {
      reporter = value;
    },
  });
};

export const captureAssertions = async <Value>(
  callback: (context: AssertionCaptureContext) => Value | Promise<Value>
): Promise<AssertionCaptureResult<Value>> => {
  if (!assertionCapture.storage) {
    assertionCapture.storage = new AsyncLocalStorage();
    holdBackGlobalReporter();
  }

  const storage = assertionCapture.storage;
  const context: AssertionCaptureState = {
    parent: peekAssertionCapture(),
    closed: false,
    failed: false,
    error: undefined,
    reports: [],
  };

  const bind = <Receiver, Arguments extends unknown[], Result>(
    invoke: (this: Receiver, ...args: Arguments) => Result
  ) =>
    function (this: Receiver, ...args: Arguments): Result {
      return storage.run(context, () => invoke.apply(this, args));
    };

  let outcome:
    | { status: 'passed'; value: Value }
    | { status: 'failed'; error: unknown };
  try {
    outcome = {
      status: 'passed',
      value: await storage.run(context, () => callback({ bind })),
    };
  } catch (error) {
    outcome = { status: 'failed', error };
  } finally {
    context.closed = true;
  }

  if (context.failed && outcome.status === 'passed')
    outcome = { status: 'failed', error: context.error };

  const reports = context.reports;
  context.reports = [];
  context.error = undefined;
  let reported = false;
  const result = outcome;
  return {
    ...result,
    report: () => {
      if (reported) return;
      reported = true;
      for (const report of reports) report();
    },
  };
};

import type { AssertionCaptureState } from '../@types/assertion-capture.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { indentation } from '../configs/indentation.js';
import { GLOBAL, initialReporter } from '../configs/poku.js';

export const deferToCapture = (
  capture: AssertionCaptureState,
  report: () => void
): void => {
  const { describeDepth, itDepth } = indentation;

  capture.reports.push(() => {
    const replayDescribeDepth = indentation.describeDepth;
    const replayItDepth = indentation.itDepth;

    indentation.describeDepth = describeDepth;
    indentation.itDepth = itDepth;

    try {
      report();
    } finally {
      indentation.describeDepth = replayDescribeDepth;
      indentation.itDepth = replayItDepth;
    }
  });
};

export const holdBack = (report: () => void): void => {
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

export const holdBackGlobalReporter = (): void => {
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

import { env } from 'node:process';
import { describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import {
  failAssertion,
  failSuite,
  insideTest,
  leaveUncaughtError,
} from './failures.js';

const { CAPTURE_SCENARIO: scenario = '' } = env;

const captureUncaughtError = () =>
  captureAssertions(() => it('captured test', leaveUncaughtError));

const reportFailedSuite = async () => {
  (await captureAssertions(failSuite)).report();
};

const recoverReportedSuite = () => {
  let attempts = 0;

  return retry(2, async () => {
    attempts++;
    if (attempts === 1) await reportFailedSuite();
  });
};

const keepOpen = () => {
  let close!: () => void;

  const open = new Promise<void>((resolve) => {
    close = resolve;
  });

  return { open, close };
};

const besideOpenCapture = async (
  captured: (open: Promise<void>) => unknown,
  callback: () => unknown
) => {
  const { open, close } = keepOpen();
  const capture = captureAssertions(() => captured(open));

  await callback();
  close();
  await capture;
};

const scenarios: Record<string, () => unknown> = {
  'beside-retry': () =>
    besideOpenCapture(
      (open) => retry(1, () => open),
      () => it('test', failAssertion)
    ),
  'beside-test': () =>
    insideTest(() =>
      besideOpenCapture((open) => it('captured test', () => open), failSuite)
    ),
  'uncaught-after-suite': async () => {
    const { open, close } = keepOpen();
    const capture = captureAssertions(() =>
      describe('captured suite', () => open)
    );

    await it('test', async () => {
      close();
      await capture;
      await leaveUncaughtError();
    });
  },
  'uncaught-discard': () => insideTest(captureUncaughtError),
  'uncaught-report': () =>
    insideTest(async () => {
      (await captureUncaughtError()).report();
    }),
  'retry-discard': () =>
    insideTest(() => retry(2, () => captureAssertions(failSuite))),
  'retry-recover': () => insideTest(recoverReportedSuite),
  'retry-exhaust': () => insideTest(() => retry(1, reportFailedSuite)),
  'after-failure-discard': () =>
    insideTest(async () => {
      failSuite();
      await captureAssertions(() => it('captured test', failSuite));
    }),
  'after-failure-retry': () =>
    insideTest(async () => {
      failSuite();
      await recoverReportedSuite();
    }),
  'after-failure-report': () =>
    insideTest(async () => {
      failSuite();
      (await captureAssertions(() => it('captured test', () => {}))).report();
    }),
  'outliving-suite': () =>
    insideTest(async () => {
      let suite!: Promise<void>;

      const { open, close } = keepOpen();
      const capture = await captureAssertions(() => {
        suite = describe('suite', async () => {
          await open;
          failAssertion();
        });
      });

      capture.report();
      close();
      await suite;
    }),
};

await scenarios[scenario]();

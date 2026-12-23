import { env } from 'node:process';
import { describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import { failAssertion, failSuite, leaveUncaughtError } from './failures.js';
import { insideTest } from './inside-test.js';

const { CAPTURE_SCENARIO: scenario = '' } = env;

const captureUncaughtError = () =>
  captureAssertions(() => it('captured test', leaveUncaughtError));

const reportCapture = async (run: () => unknown) => {
  (await captureAssertions(run)).report();
};

const reportFailedSuite = () => reportCapture(failSuite);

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

const captureLateWork = async (
  start: (open: Promise<void>) => Promise<void>
) => {
  let work!: Promise<void>;

  const { open, close } = keepOpen();
  const { report } = await captureAssertions(() => {
    work = start(open);
  });

  const finish = () => {
    close();

    return work;
  };

  return { report, finish };
};

const outliveCapture = async (
  start: (open: Promise<void>) => Promise<void>
) => {
  const { report, finish } = await captureLateWork(start);

  report();
  await finish();
};

const lateSuite = (callback: () => unknown) => (open: Promise<void>) =>
  describe('suite', async () => {
    await open;
    await callback();
  });

const lateTest = (callback: () => unknown) => (open: Promise<void>) =>
  it('late test', async () => {
    await open;
    await callback();
  });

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
  'suite-ends-first': async () => {
    const { open, close } = keepOpen();

    let capture!: ReturnType<typeof captureAssertions>;

    describe('enclosing suite', () => {
      capture = captureAssertions(async () => {
        await open;
        await it('captured test', leaveUncaughtError);
      });
    });

    close();
    (await capture).report();
  },
  'suite-starts-later': async () => {
    const { open, close } = keepOpen();
    const capture = captureAssertions(async () => {
      await open;
      await it('captured test', failSuite);
    });

    await describe('enclosing suite', async () => {
      close();
      (await capture).report();
    });
  },
  'retry-discard': () =>
    insideTest(() => retry(2, () => captureAssertions(failSuite))),
  'retry-recover': () => insideTest(recoverReportedSuite),
  'retry-exhaust': () => insideTest(() => retry(1, reportFailedSuite)),
  'retry-suite': () => {
    let attempts = 0;

    return retry(2, () => {
      attempts++;

      return insideTest(() =>
        attempts === 1
          ? reportCapture(() => it('captured test', failAssertion))
          : undefined
      );
    });
  },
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
    insideTest(() => outliveCapture(lateSuite(failAssertion))),
  'outliving-suite-discard': () =>
    insideTest(() =>
      captureAssertions(() => outliveCapture(lateSuite(failAssertion)))
    ),
  'outliving-suite-tests': () =>
    reportCapture(() =>
      outliveCapture(
        lateSuite(async () => {
          await it('late test', failSuite);
          await reportCapture(() => it('late captured test', failSuite));
        })
      )
    ),
  'outliving-suite-retry': () =>
    outliveCapture((open) =>
      describe('suite', () => lateTest(recoverReportedSuite)(open))
    ),
  'outliving-test': () =>
    reportCapture(() =>
      describe('suite', () => outliveCapture(lateTest(leaveUncaughtError)))
    ),
  'outliving-suite-report': () =>
    describe('enclosing suite', async () => {
      const { report, finish } = await captureLateWork(
        lateSuite(failAssertion)
      );

      await it('enclosing test', finish);
      await it('reporting test', report);
    }),
};

await scenarios[scenario]();

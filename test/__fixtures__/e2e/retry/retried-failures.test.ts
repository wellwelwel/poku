import { AsyncResource } from 'node:async_hooks';
import { EventEmitter, once } from 'node:events';
import { env } from 'node:process';
import { assert, describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import {
  failAssertion,
  leaveUncaughtAssertion,
  leaveUncaughtError,
  leaveUnhandledRejection,
} from '../failures.js';

type Connection = {
  ask: (onAnswer: () => unknown) => Promise<void>;
  close: () => void;
};

type ConnectedAttempt = (
  ask: Connection['ask'],
  flakyAssertion: () => void
) => unknown;

const { RETRY_SCENARIO: scenario = '', RETRY_ERROR: errorKind = '' } = env;

const leaveError =
  errorKind === 'rejection' ? leaveUnhandledRejection : leaveUncaughtError;

const failTest = () => {
  it('test', failAssertion);
};

const ignoreFailure = (assertion: () => void) => {
  try {
    assertion();
  } catch {}
};

const failFirstAttempt = () => {
  let attempts = 0;

  return () => {
    attempts++;
    assert.strictEqual(attempts, 2, 'flaky assertion');
  };
};

const besideAnotherRetry = async (
  run: (anotherStarts: Promise<unknown>) => unknown
) => {
  const events = new EventEmitter();
  const starts = once(events, 'start');
  const ends = once(events, 'end');

  const beside = run(starts);
  const another = retry(3, async () => {
    events.emit('start');
    await ends;
  });

  await beside;
  events.emit('end');
  await another;
};

const retryBesideAnother = (callback: () => unknown) =>
  besideAnotherRetry((anotherStarts) =>
    retry(2, async () => {
      await anotherStarts;
      await callback();
    })
  );

const outsideRetries = (callback: () => unknown) =>
  besideAnotherRetry(async (anotherStarts) => {
    await anotherStarts;
    await callback();
  });

const retryInnerWithConnection = async (open: () => Connection) => {
  const { ask, close } = open();
  const flakyAssertion = failFirstAttempt();

  await retry(2, () => ask(flakyAssertion));
  close();
};

const outliveRetry = async (callback: () => Promise<void>) => {
  let lateTest: unknown;

  await retry(2, () => {
    lateTest = it('test', callback);
  });
  await lateTest;
};

const openConnection = (): Connection => {
  const connection = new EventEmitter();
  const answers = setInterval(() => connection.emit('answer'));

  return {
    ask: (onAnswer) =>
      new Promise((resolve, reject) => {
        connection.once('answer', async () => {
          try {
            await onAnswer();
            resolve();
          } catch (error) {
            reject(error);
          }
        });
      }),
    close: () => clearInterval(answers),
  };
};

const openConnectionInsideTest = (): Connection => {
  let connection!: Connection;

  it('connects', () => {
    connection = openConnection();
  });

  return connection;
};

const openConnectionInsideRetry = async (open: () => Connection) => {
  let connection!: Connection;

  await retry(2, () => {
    connection = open();
  });

  return connection;
};

const retryWithConnection = async (
  { ask, close }: Connection,
  attempt: ConnectedAttempt
) => {
  const flakyAssertion = failFirstAttempt();

  try {
    await retry(3, () => retry(2, () => attempt(ask, flakyAssertion)));
  } finally {
    close();
  }
};

const askInsideTest: ConnectedAttempt = (ask, flakyAssertion) =>
  it('test', () => ask(flakyAssertion));

const scenarios: Record<string, () => unknown> = {
  test: () => retryBesideAnother(failTest),
  suite: () => retryBesideAnother(() => describe('suite', failTest)),
  recovery: () => {
    const flakyAssertion = failFirstAttempt();

    return retryBesideAnother(() => it('test', flakyAssertion));
  },
  'test-connection': () => {
    const flakyAssertion = failFirstAttempt();

    return besideAnotherRetry((anotherStarts) =>
      retry(2, async () => {
        const { ask, close } = openConnectionInsideTest();

        await anotherStarts;
        await it('test', () => ask(flakyAssertion));
        close();
      })
    );
  },
  'outside-test-connection': () =>
    outsideRetries(() =>
      it('test', () => retryInnerWithConnection(openConnection))
    ),
  'after-another': async () => {
    const another = retry(3, async () => {});

    await retry(2, async () => {
      await another;
      failTest();
    });
  },
  'late-test': () =>
    besideAnotherRetry((anotherStarts) =>
      outliveRetry(async () => {
        await anotherStarts;
        failAssertion();
      })
    ),
  'earlier-test': () =>
    besideAnotherRetry((anotherStarts) =>
      it('test', async () => {
        await anotherStarts;
        failAssertion();
      })
    ),
  'outside-test': () => outsideRetries(failTest),
  'outside-suite': () => outsideRetries(() => describe('suite', failAssertion)),
  'outside-caught-test': () =>
    outsideRetries(() => it('test', () => ignoreFailure(failAssertion))),
  'outside-uncaught-suite': () =>
    outsideRetries(() =>
      describe('suite', () => it('test', leaveUncaughtAssertion))
    ),
  'outside-only-test': () =>
    outsideRetries(() => it.only('test', failAssertion)),
  'outside-only-suite': () =>
    outsideRetries(() => describe.only('suite', failAssertion)),
  'outside-report': () =>
    outsideRetries(async () => {
      const { report } = await captureAssertions(failAssertion);

      report();
    }),
  uncaught: () => retry(2, () => it('test', leaveError)),
  'overlapping-uncaught': () =>
    retryBesideAnother(() => it('test', leaveError)),
  'earlier-uncaught': () =>
    besideAnotherRetry((anotherStarts) =>
      retry(2, () =>
        it('test', async () => {
          await anotherStarts;
          await leaveError();
        })
      )
    ),
  'outside-uncaught': () => outsideRetries(() => it('test', leaveError)),
  'nested-uncaught': () => {
    let attempts = 0;

    return it('test', () =>
      retry(2, async () => {
        attempts++;
        if (attempts === 1) await leaveError();
      }));
  },
  'nested-late-test': () => {
    const flakyAssertion = failFirstAttempt();

    return retry(3, () =>
      outliveRetry(async () => {
        await Promise.resolve();
        flakyAssertion();
      })
    );
  },
  'earlier-attempt': () => {
    const attempts = new EventEmitter();
    const nextAttempt = once(attempts, 'next');

    let lateTest: unknown;

    return retry(3, async () => {
      if (lateTest) {
        attempts.emit('next');
        return lateTest;
      }

      lateTest = it('test', async () => {
        await nextAttempt;
        failAssertion();
      });

      failAssertion();
    });
  },
  'caught-assertion': () => {
    const flakyAssertion = failFirstAttempt();

    return retry(3, async () => {
      ignoreFailure(flakyAssertion);
      await retry(2, () => {});
    });
  },
  'caught-after-retry': async () => {
    await retry(2, () => {});
    ignoreFailure(failAssertion);
  },
  'outside-callback': () =>
    retryWithConnection(openConnection(), askInsideTest),
  'outer-connection': () =>
    retry(3, () => retryInnerWithConnection(openConnection)),
  'outer-test-connection': () =>
    retry(3, () => retryInnerWithConnection(openConnectionInsideTest)),
  'reused-connection': async () =>
    retryWithConnection(
      await openConnectionInsideRetry(openConnection),
      askInsideTest
    ),
  'reused-test-connection': async () =>
    retryWithConnection(
      await openConnectionInsideRetry(openConnectionInsideTest),
      askInsideTest
    ),
  'caught-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      it('test', () => ask(() => ignoreFailure(flakyAssertion)))
    ),
  'caught-before-inner': () =>
    retryWithConnection(openConnection(), async (ask, flakyAssertion) => {
      await ask(() => ignoreFailure(flakyAssertion));
      await retry(1, () => {});
    }),
  'report-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(async () => {
        const { report } = await captureAssertions(flakyAssertion);

        report();
      })
    ),
  'test-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(() => it('test', flakyAssertion))
    ),
  'bound-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(AsyncResource.bind(() => it('test', flakyAssertion)))
    ),
};

await scenarios[scenario]();

import { AsyncResource } from 'node:async_hooks';
import { EventEmitter, once } from 'node:events';
import process, { env } from 'node:process';
import { assert, describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import {
  failAssertion,
  failSuite,
  leaveUncaughtAssertion,
  leaveUncaughtError,
  leaveUnhandledRejection,
} from '../failures.js';
import { insideTest } from '../inside-test.js';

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

const passOnlyInAttempt = (passingAttempt: number) => {
  let attempts = 0;

  return () => {
    attempts++;
    assert.strictEqual(attempts, passingAttempt, 'flaky assertion');
  };
};

const failFirstAttempt = () => passOnlyInAttempt(2);

const leaveErrorInFirstAttempt = () => {
  let attempts = 0;

  return async () => {
    attempts++;
    if (attempts === 1) await leaveError();
  };
};

const besideAnotherRetry = async (
  run: (anotherStarts: Promise<unknown>) => unknown,
  runAnother = (wait: () => Promise<void>): unknown => wait()
) => {
  const events = new EventEmitter();
  const starts = once(events, 'start');
  const ends = once(events, 'end');

  const beside = run(starts);
  const another = retry(3, () =>
    runAnother(async () => {
      events.emit('start');
      await ends;
    })
  );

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

const outliveRetry = async (
  callback: () => Promise<void>,
  startInside = (start: () => void): unknown => start()
) => {
  let lateTest: unknown;

  await retry(2, () =>
    startInside(() => {
      lateTest = it('test', callback);
    })
  );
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
  'outside-identical-tests': () => {
    const flakyAssertion = failFirstAttempt();

    return outsideRetries(() => {
      it('test', flakyAssertion);
      it('test', flakyAssertion);
    });
  },
  'outside-shared-test': () => {
    const outside = new AsyncResource('outside');
    const flakyAssertion = failFirstAttempt();

    let attempts = 0;

    const startTest = () => it('test', flakyAssertion);

    return retry(2, () => {
      attempts++;

      return attempts === 1 ? outside.runInAsyncScope(startTest) : startTest();
    });
  },
  'outside-next-retry': async () => {
    const events = new EventEmitter();
    const ends = once(events, 'end');
    const flakyAssertion = failFirstAttempt();
    const startTest = () => it('test', flakyAssertion);

    const first = retry(2, () => ends);

    startTest();

    const next = retry(2, () => ends);

    startTest();
    events.emit('end');
    await first;
    await next;
  },
  'outside-ended-retry': async () => {
    const events = new EventEmitter();
    const ends = once(events, 'end');
    const flakyAssertion = failFirstAttempt();
    const startTest = () => it('test', flakyAssertion);

    const ended = retry(2, async () => {});
    const running = retry(2, () => ends);

    startTest();
    await ended;
    startTest();
    events.emit('end');
    await running;
  },
  'outside-same-title': () => {
    const outside = new AsyncResource('outside');

    let startTest = failTest;

    return retry(2, () => {
      outside.runInAsyncScope(startTest);
      startTest = () => {
        it('test', () => {});
      };
    });
  },
  'unfinished-retry': () => {
    retry(2, () => new Promise(() => {}));
    failTest();
  },
  'unfinished-rerun': () => {
    const outside = new AsyncResource('outside');

    let attempts = 0;

    const startTest = () =>
      it('test', () => {
        if (attempts === 2) return new Promise<void>(() => {});

        failAssertion();
      });

    retry(2, () => {
      attempts++;

      return outside.runInAsyncScope(startTest);
    });
  },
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
    const leaveFirstError = leaveErrorInFirstAttempt();

    return it('test', () => retry(2, leaveFirstError));
  },
  'uncaught-beside-test': () => {
    const leaveFirstError = leaveErrorInFirstAttempt();

    return besideAnotherRetry(
      (anotherStarts) =>
        retry(2, () =>
          it('test', async () => {
            await anotherStarts;
            await leaveFirstError();
          })
        ),
      (wait) => it('another test', wait)
    );
  },
  'uncaught-beside-outside-test': () => {
    const leaveFirstError = leaveErrorInFirstAttempt();
    const events = new EventEmitter();
    const errorLeaves = once(events, 'leave');

    return besideAnotherRetry(
      async (anotherStarts) => {
        await anotherStarts;
        await it('test', () => errorLeaves);
      },
      async (wait) => {
        const ends = wait();

        await leaveFirstError();
        events.emit('leave');
        await ends;
      }
    );
  },
  'uncaught-in-callback': () => {
    const leaveFirstError = leaveErrorInFirstAttempt();

    return retryWithConnection(openConnection(), (ask) =>
      ask(() => it('test', leaveFirstError))
    );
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
  'suite-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(() => describe('suite', () => it('test', flakyAssertion)))
    ),
  'only-test-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(() => it.only('test', flakyAssertion))
    ),
  'only-suite-in-callback': () =>
    retryWithConnection(openConnection(), (ask, flakyAssertion) =>
      ask(() => describe.only('suite', () => it('test', flakyAssertion)))
    ),
  'test-in-callback-inside-suite': () =>
    describe('suite', () =>
      retryWithConnection(openConnection(), (ask, flakyAssertion) =>
        ask(() => it('test', flakyAssertion))
      )),
  'test-in-callback-beside-suite': async () => {
    const { ask, close } = openConnection();
    const flakyAssertion = failFirstAttempt();
    const events = new EventEmitter();
    const testEnds = once(events, 'test');
    const suiteEnds = once(events, 'suite');

    const recovering = retry(2, async () => {
      await ask(() => it('test', flakyAssertion));
      events.emit('test');
      await suiteEnds;
    });

    await describe('suite', () => testEnds);
    events.emit('suite');
    await recovering;
    close();
  },
  'test-in-callback-beside-retry': async () => {
    const { ask, close } = openConnection();
    const flakyAssertion = failFirstAttempt();
    const events = new EventEmitter();
    const testEnds = once(events, 'test');
    const anotherStarts = once(events, 'another');

    const recovering = retry(2, async () => {
      await ask(() => it('test', flakyAssertion));
      events.emit('test');
      await anotherStarts;
    });

    await testEnds;
    await retry(2, () => {
      events.emit('another');

      return recovering;
    });
    close();
  },
  'test-in-reused-callback': () =>
    outsideRetries(async () => {
      const { ask, close } = await openConnectionInsideRetry(openConnection);
      const flakyAssertion = failFirstAttempt();

      await retry(2, () => ask(() => it('test', flakyAssertion)));
      close();
    }),
  'late-test-in-callback': async () => {
    const { ask, close } = openConnection();
    const flakyAssertion = failFirstAttempt();

    await retry(3, () => {
      const events = new EventEmitter();
      const innerEnds = once(events, 'end');

      return outliveRetry(
        async () => {
          await innerEnds;
          flakyAssertion();
        },
        async (start) => {
          await ask(start);
          setImmediate(() => events.emit('end'));
        }
      );
    });
    close();
  },
  'flaky-suite': () => {
    const flakyAssertion = failFirstAttempt();

    return retry(2, () => describe('suite', flakyAssertion));
  },
  'flaky-nested-suite': () => {
    const flakyAssertion = failFirstAttempt();

    return retry(2, () =>
      describe('outer suite', () => describe('suite', flakyAssertion))
    );
  },
  'flaky-suite-in-callback': () =>
    insideTest(() =>
      retryWithConnection(openConnection(), (ask, flakyAssertion) =>
        ask(() => describe('suite', flakyAssertion))
      )
    ),
  'failing-suite': () => retry(2, failSuite),
  'exhausted-retry': () => {
    const flakyAssertion = passOnlyInAttempt(3);

    return retry(2, () => retry(2, () => it('test', flakyAssertion)));
  },
  'exhausted-retry-in-suite': () => {
    const flakyAssertion = failFirstAttempt();

    return retry(2, () =>
      describe('suite', () => retry(1, () => it('test', flakyAssertion)))
    );
  },
  'exhausted-retry-in-test': () => {
    const flakyAssertion = failFirstAttempt();

    return insideTest(() =>
      retry(2, () => retry(1, () => describe('suite', flakyAssertion)))
    );
  },
  'exhausted-retries': () => retry(2, () => retry(1, failTest)),
  'unfinished-recovery': () => {
    let attempts = 0;

    retry(2, () => {
      attempts++;

      return attempts === 1 ? failSuite() : new Promise(() => {});
    });
  },
  'exiting-attempt': () =>
    retry(2, () => {
      failSuite();
      process.exit(Number(env.RETRY_EXIT_CODE));
    }),
  'bound-callback': async () => {
    const { ask, close } = openConnection();
    const flakyAssertion = failFirstAttempt();

    await retryBesideAnother(() =>
      ask(AsyncResource.bind(() => it('test', flakyAssertion)))
    );
    close();
  },
};

await scenarios[scenario]();

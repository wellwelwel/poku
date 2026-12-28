import type { Configs } from '../../../../../src/@types/poku.js';
import { AsyncResource } from 'node:async_hooks';
import { extname } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  it,
  poku,
  retry,
  sleep,
} from '../../../../../src/modules/index.js';
import {
  captureAssertions,
  createReporter,
} from '../../../../../src/modules/plugins.js';

const fixtures = 'test/__fixtures__/e2e/in-process-nested-run';
const nested = `${fixtures}/nested`;
const extension = extname(fileURLToPath(import.meta.url));
const outside = new AsyncResource('outside');

let hookCalls = 0;

const countHooks = () => {
  beforeEach(() => {
    hookCalls++;
  });

  afterEach(() => {
    hookCalls++;
  });
};

const closeNestedFile = () => {
  process.stdout.write('nested file closed\n');
};

const runWithSlowHook = (configs?: Configs) =>
  poku(`${nested}/passing`, {
    ...configs,
    timeout: 0,
    beforeEach: async () => {
      await sleep(600);
    },
    afterEach: closeNestedFile,
  });

const runWithSlowSetup = (configs?: Configs) =>
  poku(`${nested}/passing`, {
    ...configs,
    plugins: [
      {
        setup: async () => {
          await sleep(600);
        },
      },
    ],
  });

const runWithLateFailure = (configs?: Configs) =>
  poku(`${nested}/failing-late`, {
    ...configs,
    isolation: 'process',
    timeout: 0,
    afterEach: closeNestedFile,
  });

const failAssertion = () => {
  assert.strictEqual(1, 2, 'calling failure');
};

const failTest = () => {
  it('calling test', failAssertion);
};

const failSuite = () => {
  describe('calling suite', failAssertion);
};

const failOutside = () => outside.runInAsyncScope(failTest);

const runUntilExit = (...earlierFiles: string[]) =>
  poku(
    [...earlierFiles, 'exiting'].map((name) => `${nested}/${name}`),
    { isolation: 'none' }
  );

const exitAfterHook = (hook: 'beforeEach' | 'afterEach') => {
  let calls = 0;

  return poku([`${nested}/passing`, `${nested}/exiting`], {
    isolation: 'none',
    [hook]: () => {
      calls++;

      if (calls === 1) throw new Error('hook failure');
    },
  });
};

const exitAfterFailure = (isolation: Configs['isolation']) =>
  poku(`${nested}/failing`, {
    isolation,
    afterEach: () => {
      assert.ok(true, 'nested success');
      process.exit(0);
    },
  });

const exitInNextAttempt = (fail: () => void) => {
  let attempts = 0;

  return retry(2, async () => {
    attempts++;

    if (attempts === 1) fail();
    else await runUntilExit();
  });
};

const exitInFailedAttempt = async (fail: () => unknown) => {
  await poku(`${nested}/passing`, { isolation: 'none' });
  await retry(2, async () => {
    await fail();
    process.exit();
  });
};

const startSuite = (path: string) => {
  describe('calling suite', async () => {
    await it('calling test', async () => {
      const code = await poku(path, { timeout: 0, noExit: true });

      assert.strictEqual(code, 0, 'nested code');
    });
  });
};

const startFailingSuite = (path: string) => {
  describe('calling suite', async () => {
    failTest();
    await poku(path);
  });
};

const expectUncaughtErrors = () =>
  it('expects uncaught errors', async () => {
    const code = await poku(`${nested}/uncaught`, {
      isolation: 'none',
      noExit: true,
      quiet: true,
    });

    assert.strictEqual(code, 1, 'nested code');
  });

const leaveUncaughtError = async () => {
  setTimeout(() => {
    throw new Error('native failure');
  });

  await sleep(20);
};

const leaveUnhandledRejection = async () => {
  Promise.reject(new Error('native failure'));

  await sleep(20);
};

const leaveErrorsAround = (
  run: () => unknown,
  leaveError: () => Promise<void>,
  leaveOtherError: () => Promise<void>
) =>
  it('leaves errors', async () => {
    await leaveError();
    await run();
    await leaveError();
    await leaveOtherError();
  });

const scenarios: Record<string, () => unknown> = {
  'no-exit': async () => {
    await poku(`${nested}/passing`, { noExit: true });
    await poku(`${nested}/passing`, { noExit: true });
  },
  pattern: () => poku(`${nested}/passing`, { testNamePattern: /nested/ }),
  reporter: () =>
    poku(`${nested}/passing`, {
      reporter: createReporter({ onItEnd: () => {} }),
    }),
  'setup-reporter': () =>
    poku(`${nested}/passing`, {
      reporter: createReporter({
        onItEnd: ({ title }) => {
          process.stdout.write(`own reporter received ${title}\n`);
        },
      }),
      plugins: [
        {
          setup: async () => {
            await poku(`${nested}/slow`, { reporter: 'poku', plugins: [] });
          },
        },
      ],
    }),
  'kept-totals': async () => {
    const totals: unknown[] = [];

    await poku(`${nested}/passing`, {
      noExit: true,
      reporter: createReporter({
        onRunResult: ({ results }) => {
          totals.push(results);
        },
      }),
    });

    assert.deepStrictEqual(
      totals,
      [{ passed: 1, failed: 0, skipped: 0, todo: 0 }],
      'nested totals'
    );
  },
  'reporter-around': () =>
    it('calling test', async () => {
      await poku(`${nested}/passing`, {
        noExit: true,
        reporter: createReporter({ onItEnd: () => {} }),
      });
    }),
  'reporter-name': () =>
    poku(`${nested}/passing`, { reporter: 'dot', noExit: true }),
  'default-reporter': async () => {
    await poku(`${nested}/passing`, { reporter: 'dot', noExit: true });
    await poku(`${nested}/passing`, { reporter: 'poku', noExit: true });
  },
  captured: async () => {
    const { report } = await captureAssertions(() =>
      poku(`${nested}/passing`, { noExit: true })
    );

    report();
  },
  stderr: async () => {
    await poku(`${nested}/passing`, { noExit: true, quiet: true });

    process.stderr.write('printed to stderr\n');
  },
  'faked-timers': () => {
    poku(`${nested}/passing`);
    Object.assign(globalThis, { setTimeout: () => 0 });
  },
  failing: () => poku(`${nested}/failing`),
  'failing-first': () => {
    failTest();
    poku(`${nested}/slow`);
  },
  'passing-beside': async () => {
    poku(`${nested}/slow`);
    await sleep(100);
  },
  'failing-beside': async () => {
    poku(`${nested}/slow`, { noExit: true }).then((code) => {
      process.stdout.write(`nested run returned ${code}\n`);
    });
    await sleep(100);
    failTest();
  },
  'failing-beside-setup': async () => {
    runWithSlowSetup({ noExit: true });
    await sleep(200);
    failTest();
  },
  'failing-first-awaited': () => {
    failTest();

    return poku(`${nested}/passing`);
  },
  'failing-as-runs-start': () => {
    for (let run = 0; run < 12; run++)
      poku([], {
        beforeEach: undefined,
        plugins: [
          {
            discoverFiles: async () => {
              for (let turn = 0; turn < run; turn++) await Promise.resolve();

              return [`${nested}/passing/nested.test${extension}`];
            },
          },
        ],
      });

    throw new Error('calling failure');
  },
  'failing-first-hook': () => {
    failTest();

    return poku(`${nested}/passing`, {
      noExit: true,
      beforeEach: () => {
        throw new Error('hook failure');
      },
    });
  },
  'failing-first-retried': () => {
    failTest();

    return retry(2, () => poku(`${nested}/passing`));
  },
  'failing-run-first': async () => {
    await poku(`${nested}/failing`);
    await poku(`${nested}/passing`);
  },
  'failing-after-pattern': async () => {
    await poku(`${nested}/passing`, { testNamePattern: /nested/ });
    failTest();
  },
  'failing-after-plugin-run': async () => {
    await poku(`${nested}/passing`, {
      testNamePattern: /nested/,
      plugins: [
        {
          setup: async () => {
            await poku(`${nested}/passing`, { plugins: [] });
          },
        },
      ],
    });
    failTest();
  },
  'failing-run-after-no-exit': async () => {
    await poku(`${nested}/passing`, { noExit: true });
    await poku(`${nested}/failing`);
  },
  'failing-run-beside': () => {
    poku(`${nested}/failing`);
    poku(`${nested}/slow`);
  },
  retried: () => retry(2, () => poku(`${nested}/flaky`)),
  'retried-code': () =>
    retry(2, async () => {
      const code = await poku(`${nested}/failing`, { noExit: true });

      assert.strictEqual(code, 1, 'nested code');
    }),
  missing: () => poku(`${nested}/missing`),
  exiting: () => runUntilExit(),
  'exiting-after-failing-file': () => runUntilExit('failing'),
  'exiting-after-before-each': () => exitAfterHook('beforeEach'),
  'exiting-after-after-each': () => exitAfterHook('afterEach'),
  'exiting-between-files': () =>
    poku([`${nested}/failing`, `${nested}/exiting-after-end`], {
      isolation: 'none',
      afterEach: async () => {
        await sleep(300);
      },
    }),
  'exiting-in-loud-run': () => poku(`${nested}/exiting`, { quiet: false }),
  'exiting-in-quiet-run': async () => {
    assert.ok(true, 'calling success');
    await poku(`${nested}/exiting`, { quiet: true });
  },
  'exiting-after-file': () => exitAfterFailure('none'),
  'exiting-after-isolated-file': () => exitAfterFailure('process'),
  'exiting-after-isolated-suite': () =>
    poku([], {
      plugins: [
        {
          setup: async () => {
            await poku(`${nested}/failing`, {
              isolation: 'process',
              noExit: true,
              plugins: [],
            });
            await runUntilExit();
          },
        },
      ],
    }),
  'exiting-after-expected-run': async () => {
    await poku(`${nested}/failing`, { isolation: 'none', noExit: true });
    await runUntilExit();
  },
  'exiting-in-no-exit-run': () =>
    poku([`${nested}/failing`, `${nested}/exiting`], { noExit: true }),
  'exiting-after-exit-event': async () => {
    const run = runUntilExit('failing');

    process.emit('exit', 0);
    await run;
  },
  'exiting-itself-before-retry': () =>
    exitInFailedAttempt(() => poku(`${nested}/failing`)),
  'exiting-itself-before-recovery': () => exitInFailedAttempt(failOutside),
  'exiting-after-recovery': () => exitInNextAttempt(failTest),
  'failing-first-exiting': () => {
    failTest();

    return runUntilExit();
  },
  'failing-suite': () => startFailingSuite(`${nested}/passing`),
  'failing-suite-exiting': () => startFailingSuite(`${nested}/exiting`),
  'failing-beside-exiting': async () => {
    poku(`${nested}/exiting-late`);
    await sleep(100);
    failTest();
  },
  'emitting-before-exit': async () => {
    await poku(`${nested}/passing`);
    process.emit('beforeExit', 0);
    await sleep(10);
    process.exit();
  },
  'exiting-before-retry': () =>
    retry(2, () => {
      failTest();

      return runUntilExit();
    }),
  'exiting-before-recovery': () => exitInNextAttempt(failOutside),
  'exiting-before-suite-recovery': () => exitInNextAttempt(failSuite),
  repeated: async () => {
    const codes = new Set<unknown>();

    for (let run = 0; run < 50; run++)
      codes.add(await poku(`${nested}/failing`, { noExit: true, quiet: true }));

    assert.deepStrictEqual([...codes], [1], 'nested codes');
  },
  'fail-fast': () =>
    poku([`${nested}/failing`, `${nested}/passing`], {
      failFast: true,
      noExit: true,
    }),
  'expected-failure': () => poku(`${nested}/failing`, { noExit: true }),
  suite: async () => {
    countHooks();

    await describe('calling suite', async () => {
      await it('expects a failure', async () => {
        const code = await poku(`${nested}/failing`, {
          noExit: true,
          quiet: true,
        });

        assert.strictEqual(code, 1, 'nested code');
      });

      it('expects its hooks', () => {
        assert.strictEqual(hookCalls, 3, 'hook calls');
      });
    });
  },
  uncaught: async () => {
    const listeners = process.listenerCount('unhandledRejection');

    await expectUncaughtErrors();
    await describe('calling suite', expectUncaughtErrors);

    const { report } = await captureAssertions(expectUncaughtErrors);

    report();

    assert.strictEqual(
      process.listenerCount('unhandledRejection'),
      listeners,
      'listener count'
    );
  },
  'uncaught-in-suite': () =>
    describe('calling suite', async () => {
      await poku(`${nested}/uncaught`, { noExit: true });
    }),
  'uncaught-last': () =>
    describe('calling suite', async () => {
      await it('leaves an error', leaveUncaughtError);
    }),
  'uncaught-last-beside-run': () =>
    describe('calling suite', async () => {
      await expectUncaughtErrors();
      await it('leaves an error', leaveUncaughtError);
    }),
  'uncaught-first': () =>
    leaveErrorsAround(() => {}, leaveUncaughtError, leaveUnhandledRejection),
  'uncaught-first-beside-run': () =>
    leaveErrorsAround(
      expectUncaughtErrors,
      leaveUncaughtError,
      leaveUnhandledRejection
    ),
  'unhandled-first': () =>
    leaveErrorsAround(() => {}, leaveUnhandledRejection, leaveUncaughtError),
  'unhandled-first-beside-run': () =>
    leaveErrorsAround(
      expectUncaughtErrors,
      leaveUnhandledRejection,
      leaveUncaughtError
    ),
  'uncaught-after': () =>
    it('leaves an error after a nested run', async () => {
      await expectUncaughtErrors();
      await leaveUncaughtError();
    }),
  'uncaught-after-suite': async () => {
    let run: Promise<unknown> | undefined;

    await describe('calling suite', async () => {
      run = poku(`${nested}/slow`, { noExit: true, quiet: true });
      await sleep(300);
    });
    await run;
    await it('leaves an error after its suite', leaveUncaughtError);
  },
  only: () =>
    describe.only('calling suite', async () => {
      const code = await poku([`${fixtures}/other/failing`, `${nested}/only`], {
        noExit: true,
      });

      let testCalls = 0;

      it('calling test', () => {
        testCalls++;
      });

      assert.strictEqual(code, 0, 'nested code');
      assert.strictEqual(testCalls, 1, 'calling test calls');
    }),
  hanging: () => poku(`${nested}/hanging`),
  'hanging-alone': () =>
    poku(`${nested}/hanging`, { timeout: 0, noExit: true }),
  'hanging-hook': () =>
    poku(`${nested}/passing`, { beforeEach: () => new Promise(() => {}) }),
  'hanging-setup': () => {
    poku(`${nested}/passing`, {
      plugins: [{ setup: () => new Promise(() => {}) }],
    });
  },
  'nested-in-process': async () => {
    countHooks();

    await poku(`${nested}/failing`, { isolation: 'none', noExit: true });

    it('expects its hooks', () => {
      assert.strictEqual(hookCalls, 1, 'hook calls');
    });
  },
  'unawaited-failing': () => startSuite(`${nested}/failing`),
  'unawaited-consecutive': () => {
    describe('calling suite', async () => {
      await poku(`${nested}/passing`);
      await poku(`${fixtures}/other/failing-late`);
    });
  },
  'unawaited-hanging': () => startSuite(`${nested}/hanging`),
  slow: async () => {
    const code = await poku(`${nested}/slow`, {
      timeout: 0,
      noExit: true,
      afterEach: closeNestedFile,
    });

    assert.strictEqual(code, 0, 'nested code');
  },
  'slow-files': () =>
    poku([`${nested}/slow`, `${nested}/passing`], { timeout: 0 }),
  'slow-files-code': async () => {
    const code = await poku([`${nested}/slow`, `${nested}/passing`], {
      timeout: 0,
      noExit: true,
    });

    process.stdout.write(`nested run returned ${code}\n`);
  },
  'slow-process': () =>
    poku([`${nested}/slow`, `${nested}/passing`], {
      isolation: 'process',
      sequential: true,
      timeout: 0,
    }),
  'slow-deeper': () => poku(`${nested}/deeper`, { timeout: 0 }),
  'slow-setup': () => runWithSlowSetup({ timeout: 0 }),
  'failing-late': () => runWithLateFailure(),
  'expected-late-failure': async () => {
    const code = await runWithLateFailure({ noExit: true });

    assert.strictEqual(code, 1, 'nested code');
  },
  'slow-hook': () => runWithSlowHook(),
  'slow-hook-process': () => runWithSlowHook({ isolation: 'process' }),
  pausing: async () => {
    await poku(`${nested}/slow`, { timeout: 0 });
    await sleep(50);
    await poku(`${nested}/passing`, { timeout: 0 });
  },
};

await scenarios[process.env.SCENARIO!]();

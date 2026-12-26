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
const outside = new AsyncResource('outside');

const cleaningPlugin = {
  teardown: () => announce('nested teardown'),
};

let hookCalls = 0;

const failHook = (hook: string) => () => {
  throw new Error(`${hook} failure`);
};

const delay = async () => {
  await sleep(600);
};

const announce = (event: string) => {
  process.stdout.write(`${event}\n`);
};

const countHooks = () => {
  beforeEach(() => {
    hookCalls++;
  });

  afterEach(() => {
    hookCalls++;
  });
};

const failTest = () => {
  it('calling test', () => {
    assert.strictEqual(1, 2, 'calling failure');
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

const expectSuccess = async (configs: Configs) => {
  const code = await poku([`${nested}/slow`, `${nested}/passing`], {
    ...configs,
    timeout: 0,
    noExit: true,
    plugins: [],
  });

  assert.strictEqual(code, 0, 'nested code');
};

const cleanUp = (configs: Configs) =>
  poku(`${nested}/slow`, {
    ...configs,
    timeout: 0,
    afterEach: () => announce('nested hook'),
    plugins: [cleaningPlugin],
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
  'failing-first-awaited': () => {
    failTest();

    return poku(`${nested}/passing`);
  },
  'failing-first-retried': () => {
    failTest();

    return retry(2, () => poku(`${nested}/passing`));
  },
  'failing-run-first': async () => {
    await poku(`${nested}/failing`);
    await poku(`${nested}/passing`);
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
  'exiting-before-recovery': () =>
    retry(2, async () => {
      outside.runInAsyncScope(failTest);
      await poku(`${nested}/exiting`, { isolation: 'none' });
    }),
  missing: () => poku(`${nested}/missing`, { plugins: [cleaningPlugin] }),
  'joining-plugin': async () => {
    const cleanUps: string[] = [];

    const createPlugin = (name: string) => ({
      teardown: () => {
        cleanUps.push(name);
      },
    });

    await poku(`${nested}/passing`, {
      plugins: [
        createPlugin('first'),
        {
          discoverFiles: (_, { configs }) => {
            configs.plugins?.push(createPlugin('joining'));

            return [];
          },
        },
      ],
    });

    assert.deepStrictEqual(cleanUps, ['first', 'joining'], 'clean-ups');
  },
  'repeated-plugin': async () => {
    let openResources = 0;

    const plugin = {
      setup: () => {
        openResources++;
      },
      teardown: () => {
        openResources--;
      },
    };

    await poku(`${nested}/passing`, {
      plugins: [plugin, plugin, { setup: failHook('setup') }],
    }).catch(() => {});

    assert.strictEqual(openResources, 0, 'open resources');
  },
  'failing-setup': () =>
    poku(`${nested}/passing`, {
      plugins: [cleaningPlugin, { setup: failHook('setup') }],
    }),
  'failing-discovery': () =>
    poku(`${nested}/passing`, {
      plugins: [cleaningPlugin, { discoverFiles: failHook('discovery') }],
    }),
  'failing-teardown': () =>
    poku(`${nested}/passing`, {
      quiet: true,
      plugins: [{ teardown: failHook('teardown') }, cleaningPlugin],
    }),
  'failing-setup-and-teardown': () =>
    poku(`${nested}/passing`, {
      plugins: [
        { teardown: failHook('teardown') },
        cleaningPlugin,
        { setup: failHook('setup') },
      ],
    }),
  'slow-clean-up': () =>
    poku(`${nested}/passing`, {
      plugins: [
        {
          teardown: async () => {
            await sleep(100);
            announce('nested teardown');
          },
        },
        { setup: failHook('setup') },
      ],
    }),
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
  emitting: () => poku(`${nested}/emitting`),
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
  excluding: async () => {
    const file = `nested.test${extname(fileURLToPath(import.meta.url))}`;
    const code = await poku(`${nested}/failing/${file}`, {
      exclude: /failing/,
      noExit: true,
    });

    assert.strictEqual(code, 0, 'nested code');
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
  'uncaught-after': async () => {
    await it('leaves an error after a nested run', async () => {
      await expectUncaughtErrors();
      await leaveUncaughtError();
    });
  },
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
  hanging: async () => {
    const code = await poku([`${nested}/hanging`, `${nested}/passing`], {
      noExit: true,
    });
    const nextCode = await poku(`${nested}/emitting`, { noExit: true });

    assert.strictEqual(code, 1, 'nested code');
    assert.strictEqual(nextCode, 0, 'next nested code');
  },
  'hanging-alone': () =>
    poku(`${nested}/hanging`, { timeout: 0, noExit: true, plugins: [] }),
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
  'unawaited-hanging': () => startSuite(`${nested}/hanging`),
  slow: () => expectSuccess({}),
  'slow-process': () =>
    expectSuccess({ isolation: 'process', sequential: true }),
  'slow-faked-timers': () => {
    const run = poku(`${nested}/slow`, { timeout: 0 });

    Object.assign(globalThis, { setTimeout: () => 0 });

    return run;
  },
  'slow-setup': () =>
    poku(`${nested}/passing`, { timeout: 0, plugins: [{ setup: delay }] }),
  'slow-setup-missing': () =>
    poku(`${nested}/missing`, { timeout: 0, plugins: [{ setup: delay }] }),
  'slow-first-setup': () =>
    poku(`${nested}/passing`, {
      timeout: 0,
      plugins: [
        {
          setup: delay,
          discoverFiles: () => {
            announce('first discovery');
            return [];
          },
          teardown: () => announce('first teardown'),
        },
        {
          setup: () => announce('second setup'),
          teardown: () => announce('second teardown'),
        },
      ],
    }),
  'slow-failing-setup': () =>
    poku(`${nested}/passing`, {
      timeout: 0,
      plugins: [
        { teardown: () => announce('first teardown') },
        {
          setup: () => delay().then(failHook('setup')),
          teardown: () => announce('second teardown'),
        },
      ],
    }),
  'slow-discovery': () =>
    poku(`${nested}/passing`, {
      timeout: 0,
      plugins: [
        {
          discoverFiles: async () => {
            await delay();
            return [];
          },
        },
      ],
    }),
  'slow-hook': () =>
    poku(`${nested}/passing`, { timeout: 0, beforeEach: delay }),
  'slow-hook-process': () =>
    poku(`${nested}/passing`, {
      isolation: 'process',
      timeout: 0,
      beforeEach: delay,
    }),
  'failing-hook': () =>
    poku(`${nested}/passing`, {
      timeout: 0,
      beforeEach: async () => {
        await delay();
        throw new Error('hook failure');
      },
    }),
  leaving: () => poku(`${nested}/leaving`, { timeout: 0 }),
  blocking: () => poku(`${nested}/blocking`, { timeout: 50 }),
  'long-process': () =>
    poku(`${nested}/long`, {
      isolation: 'process',
      timeout: 0,
      plugins: [
        {
          onTestProcess: (child) => {
            child.once('close', (_, signal) => {
              announce(`nested process ended by ${signal}`);
            });
          },
        },
      ],
    }),
  'stubborn-process': () =>
    poku(`${nested}/stubborn`, { isolation: 'process', timeout: 0 }),
  endless: async () => {
    while (true) await poku(`${nested}/slow`, { timeout: 0 });
  },
  consecutive: async () => {
    await poku(`${nested}/slow`, { timeout: 0 });
    await poku(`${nested}/passing`, {
      plugins: [{ setup: () => announce('nested test setup') }],
    });
  },
  'pausing-suite': () => {
    describe('calling suite', async () => {
      await poku(`${nested}/passing`, { timeout: 0 });
      await sleep(8);
      await poku(`${nested}/slow`, { timeout: 0 });
    });
  },
  pausing: async () => {
    await poku(`${nested}/slow`, { timeout: 0 });
    await sleep(50);
    await poku(`${nested}/passing`, { timeout: 0 });
  },
  'clean-up': () => cleanUp({}),
  'clean-up-process': () => cleanUp({ isolation: 'process' }),
};

await scenarios[process.env.SCENARIO!]();

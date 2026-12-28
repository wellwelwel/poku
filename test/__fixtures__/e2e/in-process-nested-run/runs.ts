import type { Configs } from '../../../../src/@types/poku.js';
import { extname, resolve } from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers';
import { exit, it, poku, retry, sleep } from '../../../../src/modules/index.js';
import { createReporter } from '../../../../src/modules/plugins.js';

const fixtures = 'test/__fixtures__/e2e/in-process-nested-run';

const run = (paths: string[], configs?: Configs) =>
  poku(
    paths.map((path) => `${fixtures}/${path}`),
    { isolation: 'none', ...configs, noExit: true }
  );

const runLater = (milliseconds: number, paths: string[], configs?: Configs) =>
  run(paths, {
    ...configs,
    plugins: [
      {
        setup: async () => {
          await sleep(milliseconds);
        },
      },
    ],
  });

const runBesideTimeout = async (startRun: () => Promise<unknown>) => {
  const firstRun = run(['caller'], { timeout: 500 });

  await sleep(200);

  return Promise.all([firstRun, startRun()]);
};

const runHookBesideTimeout = (configs?: Configs) =>
  runBesideTimeout(() =>
    run(['other/passing'], {
      ...configs,
      timeout: 0,
      beforeEach: async () => {
        await sleep(600);
      },
    })
  );

const countDuringTimeout = async (
  createConfigs: (count: () => void) => Configs
) => {
  let calls = 0;

  await run(['caller', 'other/lasting'], {
    ...createConfigs(() => {
      calls++;
    }),
    timeout: 500,
  });

  return calls;
};

const runDiscovered = (path: string) =>
  run([], { plugins: [{ discoverFiles: () => [path] }] });

const scenarios: Record<string, () => Promise<unknown>> = {
  caller: () => run(['caller']),
  'later-run': async () => {
    await run(['caller']);

    return run(['other/failing']);
  },
  'many-callers': async () => {
    let warnings = 0;

    process.on('warning', () => {
      warnings++;
    });
    await retry(1, () => run(Array.from({ length: 12 }, () => 'caller')));
    await sleep(0);

    return warnings;
  },
  'outer-plugin': async () => {
    const hooks: string[] = [];

    await run(['caller'], {
      plugins: [
        {
          setup: () => {
            hooks.push('setup');
          },
          teardown: () => {
            hooks.push('teardown');
          },
        },
      ],
    });

    return hooks;
  },
  'path-forms': async () => {
    const extension = extname(import.meta.url);
    const failing = `${fixtures}/other/failing/other.test${extension}`;
    const passing = `${fixtures}/other/passing/other.test${extension}`;

    return [
      await runDiscovered(resolve(failing)),
      await runDiscovered(failing),
      await runDiscovered(resolve(passing)),
      await runDiscovered(passing),
    ];
  },
  'default-reporter': async () => {
    let nestedTests = 0;

    await run(['caller'], {
      reporter: createReporter({
        onItEnd: ({ title }) => {
          if (title === 'nested test') nestedTests++;
        },
      }),
    });

    return nestedTests;
  },
  'after-captured-run': async () => {
    await run(['caller'], {
      reporter: createReporter({
        onAssertionSuccess: undefined,
        onAssertionFailure: undefined,
      }),
    });

    return run(['other/passing'], { reporter: undefined });
  },
  'later-isolated-run': async () => {
    await run(['caller']);

    return run(['other/titled'], { isolation: 'process' });
  },
  'start-time': async () => {
    let firstFile = 0;
    let runStart = 0;

    await run(['other/passing', 'caller'], {
      reporter: createReporter({
        onFileStart: () => {
          firstFile ||= Date.now();
        },
        onRunResult: ({ timespan }) => {
          runStart = timespan.started.getTime();
        },
      }),
    });

    return runStart <= firstFile;
  },
  timeout: () => run(['caller'], { timeout: 300 }),
  'test-in-hook': () =>
    run(['other/passing'], {
      beforeEach: () => it('test in a hook', () => sleep(10)),
    }),
  'exiting-after-file': () =>
    run(['nested/failing'], {
      afterEach: () => {
        process.exit(0);
      },
    }),
  'exiting-after-isolated-suite': () =>
    run([], {
      plugins: [
        {
          setup: async () => {
            await run(['nested/failing'], {
              isolation: 'process',
              plugins: [],
            });
            await run(['nested/exiting']);
          },
        },
      ],
    }),
  'run-after-timeout': async () => {
    await run(['caller'], {
      timeout: 300,
      reporter: createReporter({ onItEnd: () => {} }),
    });

    return run(['nested/slow', 'other/passing'], {
      timeout: 0,
      reporter: 'poku',
    });
  },
  'isolated-run-after-timeout': async () => {
    let hookCalls = 0;

    await run(['caller'], { timeout: 500 });
    await run(['nested/slow'], {
      isolation: 'process',
      timeout: 0,
      beforeEach: () => {
        hookCalls++;
      },
    });

    return hookCalls;
  },
  'timeout-during-setup': () =>
    countDuringTimeout((count) => ({
      reporter: createReporter({ onRunStart: count }),
    })),
  'timeout-file-starts': () =>
    countDuringTimeout((count) => ({
      reporter: createReporter({ onFileStart: count }),
    })),
  'timeout-hooks': () => countDuringTimeout((count) => ({ beforeEach: count })),
  'timeout-duration': async () => {
    let runDuration = 0;

    await run(['caller'], {
      timeout: 300,
      plugins: [
        {
          teardown: async ({ timespan }) => {
            await sleep(600);
            runDuration = timespan.duration;
          },
        },
      ],
    });

    return runDuration < 600;
  },
  'overlapping-runs': () =>
    Promise.all([run(['nested/slow']), runLater(100, ['nested/slow'])]),
  'overlapping-failure': async () => {
    const runs = [run(['nested/slow']), runLater(100, ['other/failing-late'])];

    await sleep(200);
    runs.push(run(['nested/slow'], { plugins: [] }));

    return Promise.all(runs);
  },
  'overlapping-caller': () =>
    Promise.all([run(['caller']), runLater(100, ['nested/slow'])]),
  'overlapping-waiting-caller': () =>
    Promise.all([run(['caller']), runLater(400, ['nested/slow'])]),
  'overlapping-hook': () => {
    const firstRun = run(['nested/slow']);
    let hookCalls = 0;

    return runLater(100, ['other/passing'], {
      reporter: createReporter({ onAssertionSuccess: () => {} }),
      beforeEach: async () => {
        hookCalls++;

        if (hookCalls === 2) await firstRun;
      },
    });
  },
  'overlapping-timeout': () =>
    Promise.all([
      run(['caller'], { timeout: 1000 }),
      runLater(600, ['other/calling']),
    ]),
  'beside-timeout': () =>
    runBesideTimeout(() => run(['nested/slow'], { timeout: 0 })),
  'beside-timeout-failing-last': () =>
    runBesideTimeout(() => run(['other/failing-last'], { timeout: 0 })),
  'beside-timeout-files': () =>
    runBesideTimeout(() =>
      run(['nested/slow', 'other/passing'], { timeout: 0 })
    ),
  'beside-timeout-hook': () => runHookBesideTimeout(),
  'beside-timeout-process-hook': () =>
    runHookBesideTimeout({ isolation: 'process' }),
  'beside-timeout-setup': () =>
    runBesideTimeout(() => runLater(600, ['other/passing'], { timeout: 0 })),
};

console.log(`returned ${await scenarios[process.argv[2]]()}`);
exit(0);
setTimeout(() => process.exit(), 1000).unref();

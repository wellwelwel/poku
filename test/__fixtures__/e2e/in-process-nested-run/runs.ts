import type { ChildProcess } from 'node:child_process';
import type { Configs } from '../../../../src/@types/poku.js';
import { once } from 'node:events';
import { basename, extname, resolve } from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers';
import { exit, poku, retry, sleep } from '../../../../src/modules/index.js';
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

const runUntilReady = (onProcess: (child: ChildProcess) => void) =>
  run(['caller'], {
    plugins: [
      {
        onTestProcess: (child) => {
          child.stdout?.once('data', () => run(['missing']));
          onProcess(child);
        },
      },
    ],
  });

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
  'setup-exit': async () => {
    let exits = 0;

    const code = await run(['other/passing'], {
      isolation: process.env.SCENARIO,
      reporter: createReporter({
        onExit: () => {
          exits++;
        },
      }),
      plugins: [
        {
          setup: async () => {
            await poku(`${fixtures}/other/passing`, {
              noExit: false,
              plugins: [],
            });
          },
        },
      ],
    });

    return `${code} after ${exits} exits`;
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
  starts: async () => {
    const starts: string[] = [];

    await run(['caller'], {
      timeout: 300,
      reporter: createReporter({
        onRunStart: () => {
          starts.push('run');
        },
        onFileStart: ({ path }) => {
          starts.push(basename(path.relative).split('.')[0]);
        },
      }),
    });
    await sleep(600);

    return starts;
  },
  timeout: () => run(['caller'], { timeout: 300 }),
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
  'stubborn-process': async () => {
    const output: string[] = [];
    let ending: Promise<unknown[]> | undefined;

    const readOutput = (data: unknown) => {
      output.push(...(String(data).match(/ready|left behind/g) ?? []));
    };

    await runUntilReady((child) => {
      ending = once(child, 'close');
      child.stdout?.on('data', readOutput);
      child.stderr?.on('data', readOutput);
    });

    const [, signal] = (await ending) ?? [];

    return `${signal} after ${output}`;
  },
  'stubborn-process-exit': async () => {
    await runUntilReady(() => {});
    process.exit();
  },
  'timeout-between-runs': async () => {
    const timeout = 300;
    let end = 0;
    let slowResults = 0;

    await run(['caller'], {
      timeout,
      reporter: createReporter({
        onFileStart: () => {
          end ||= Date.now() + timeout;
        },
        onFileResult: ({ path }) => {
          if (path.relative.includes('slow')) slowResults++;
        },
      }),
      plugins: [
        {
          teardown: async () => {
            await sleep(end - Date.now() - 5);
          },
        },
      ],
    });

    return slowResults;
  },
  'overlapping-runs': () =>
    Promise.all([run(['nested/slow']), runLater(100, ['nested/slow'])]),
  'overlapping-failure': async () => {
    const runs = [run(['nested/slow']), runLater(100, ['other/failing-late'])];

    await sleep(200);
    runs.push(run(['nested/slow'], { plugins: [] }));

    return Promise.all(runs);
  },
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
  'overlapping-caller': () =>
    Promise.all([run(['caller']), runLater(100, ['other/failing-late'])]),
  'overlapping-chain': async () => {
    const callerRun = run(['caller'], { timeout: 300 });

    await sleep(100);

    const secondCode = await run(['nested/slow']);
    const thirdCode = await run(['nested/slow']);

    return [await callerRun, secondCode, thirdCode];
  },
  'overlapping-timeout': () =>
    Promise.all([
      run(['caller'], { timeout: 1000 }),
      runLater(600, ['other/calling']),
    ]),
};

console.log(`returned ${await scenarios[process.argv[2]]()}`);
exit(0);
setTimeout(() => process.exit(), 1000).unref();

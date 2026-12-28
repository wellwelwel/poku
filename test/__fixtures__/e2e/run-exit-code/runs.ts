import type { Configs } from '../../../../src/@types/poku.js';
import { AsyncResource } from 'node:async_hooks';
import process from 'node:process';
import {
  assert,
  describe,
  exit,
  it,
  poku,
  retry,
} from '../../../../src/modules/index.js';
import {
  captureAssertions,
  createReporter,
} from '../../../../src/modules/plugins.js';

const [isolation, scenario] = process.argv.slice(2);
const outside = new AsyncResource('outside');

const run = (name: string, configs?: Configs) =>
  poku(`test/__fixtures__/e2e/in-process-nested-run/nested/${name}`, {
    isolation,
    quiet: true,
    ...configs,
  });

const createFlakyRun = () => {
  let attempts = 0;

  return () => {
    attempts++;

    return run(attempts === 1 ? 'failing' : 'passing');
  };
};

const scenarios: Record<string, () => unknown> = {
  'failing-run': async () => {
    await run('failing');
    await run('passing');
  },
  'failing-test': async () => {
    it('test', () => {
      assert.ok(false, 'failure');
    });
    await run('passing');
  },
  'custom-code': async () => {
    process.exitCode = 2;
    await run('passing');
  },
  'error-in-hook': () =>
    run('passing', {
      plugins: [
        {
          setup: () => {
            Promise.reject(new Error('stray error'));
          },
        },
      ],
    }),
  'passing-run-in-hook': () =>
    run('failing', {
      plugins: [{ teardown: () => run('passing', { plugins: [] }) }],
    }),
  'run-beside': () => Promise.all([run('failing'), run('slow')]),
  passing: async () => {
    await run('passing');
    console.log(`exit code: ${process.exitCode}`);
  },
  'explicit-zero': async () => {
    await run('failing');
    exit(0);
  },
  'reported-codes': async () => {
    const configs: Configs = {
      quiet: false,
      reporter: createReporter({
        onRunResult: ({ code }) => console.log(`run: ${code}`),
        onExit: ({ code }) => console.log(`exit: ${code}`),
      }),
    };

    await run('passing', configs);
    await run('failing', configs);
    await run('passing', configs);
  },
  'discarded-capture': () => {
    const flakyRun = createFlakyRun();

    return retry(2, async () => {
      await captureAssertions(flakyRun);
    });
  },
  'retried-run': () => retry(2, createFlakyRun()),
  'retried-run-from-outside': () => {
    const flakyRun = createFlakyRun();

    return retry(2, () => outside.runInAsyncScope(() => it('test', flakyRun)));
  },
  'retried-suite': () => {
    const flakyRun = createFlakyRun();

    return retry(2, () => describe('suite', flakyRun));
  },
  'exhausted-retry': () =>
    retry(2, () => describe('suite', () => run('failing'))),
};

await scenarios[scenario]();

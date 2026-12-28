import type { Configs } from '../../../../../src/@types/poku.js';
import { once } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
import process from 'node:process';
import timers from 'node:timers/promises';
import {
  assert,
  beforeEach,
  describe,
  it,
  poku,
  retry,
  sleep,
} from '../../../../../src/modules/index.js';
import { captureAssertions } from '../../../../../src/modules/plugins.js';

const fixtures = 'test/__fixtures__/e2e/in-process-not-awaited';

const run = (path: string, configs?: Configs) =>
  poku(`${fixtures}/${path}`, { ...configs, noExit: true });

const pass = async () => {
  await sleep(50);
  assert.ok(true, 'late success');
};

const fail = async () => {
  await sleep(50);
  assert.ok(false, 'late failure');
};

const failAtOnce = () => {
  assert.ok(false, 'failure');
};

const endProcess = async () => {
  await pass();
  process.exit(0);
};

const scenarios: Record<string, () => unknown> = {
  test: () => it('late test', fail),
  'untitled test': () => it(fail),
  suite: () => describe('late suite', fail),
  'suite with a test': () =>
    describe('late suite', async () => {
      await it('late test', fail);
    }),
  'suite that awaits none of its tests': () =>
    describe('suite', () => {
      it('late test', fail);
    }),
  'function with consecutive tests': async () => {
    await it('first test', () => {});
    await it('second test', pass);
    await it('late test', fail);
  },
  'test that starts after other steps': async () => {
    for (let step = 0; step < 20; step++) await undefined;

    await it('late test', fail);
  },
  'test whose hook fails': () => {
    beforeEach(() => {
      throw new Error('hook failure');
    });

    return it('test', () => {});
  },
  'test that goes on when the process is about to end': () =>
    it('late test', async () => {
      await once(process, 'beforeExit');
      await pass();
      await once(process, 'beforeExit');
      await fail();
    }),
  'test before a failure of the file': () => {
    it('late test', fail);
    failAtOnce();
  },
  'retry without tests': () => retry(2, fail),
  'retry with a delay': () =>
    retry({ attempts: 2, delay: 50 }, () => it('flaky test', failAtOnce)),
  'captured retry with a delay': async () => {
    const captured = await captureAssertions(() =>
      retry({ attempts: 2, delay: 50 }, () => it('flaky test', failAtOnce))
    );

    captured.report();
  },
  'run of a hanging file': () =>
    it('late test', async () => {
      await sleep(50);
      await run('hanging');
      await fail();
    }),
  'test beside a run': async () => {
    it('late test', async () => {
      await sleep(200);
      assert.ok(false, 'late failure');
    });

    await run('hanging');
  },
  'run whose test fails after it': () => run('failing'),
  'run that times out': async () => {
    assert.strictEqual(await run('lasting', { timeout: 50 }), 1);
  },
  'run while the clock is stopped': () => {
    run('healthy');
    Object.assign(timers, { setTimeout: () => new Promise(() => {}) });
    syncBuiltinESMExports();
  },
  'run that never ends': () =>
    it('late test', async () => {
      await sleep(50);
      await run('healthy', {
        plugins: [{ setup: () => new Promise(() => {}) }],
      });
    }),
  'only test': () => it.only('late test', fail),
  'only suite': () => describe.only('late suite', fail),
  'slow test': () => it('slow test', () => sleep(2000)),
  'retry that ends beside a run': () =>
    it('late test', async () => {
      await Promise.all([retry(1, pass), run('healthy')]);
    }),
  'passing test': () => it('late test', pass),
  'hanging test': () => it('hanging test', () => new Promise(() => {})),
  'hanging test beside a slow listener': () =>
    it('hanging test', async () => {
      await pass();
      process.on('beforeExit', () => {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
      });
      await new Promise(() => {});
    }),
  'test that clears the exit code': () => {
    process.exitCode = 1;

    return it('late test', async () => {
      await pass();
      process.exitCode = 0;
    });
  },
  'failed test before one that ends the process': () => {
    it('failed test', failAtOnce);
    it('late test', endProcess);
  },
  'failure of the file after a test that ends the process': () => {
    it('late test', endProcess);

    throw new Error('failure');
  },
  'test that fakes the ticks': () => {
    process.nextTick = () => {};

    return it('late test', pass);
  },
  'test beside an open timer': () => {
    setTimeout(() => {}, 2000);

    return it('late test', pass);
  },
  'retry beside an open timer': () => {
    setTimeout(() => {}, 2000);

    return retry(1, pass);
  },
  'test that opens a timer when the process is about to end': () =>
    it('late test', async () => {
      await once(process, 'beforeExit');
      setTimeout(() => process.exit(0), 2000);
    }),
  'exiting test': () =>
    it('late test', async () => {
      await pass();
      process.exit(1);
    }),
};

scenarios[process.env.SCENARIO!]();

import process from 'node:process';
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
      await poku('test/__fixtures__/e2e/in-process-not-awaited/hanging', {
        noExit: true,
      });
      await fail();
    }),
  'run that never ends': () =>
    it('late test', async () => {
      await sleep(50);
      await poku('test/__fixtures__/e2e/in-process-not-awaited/healthy', {
        noExit: true,
        plugins: [{ setup: () => new Promise(() => {}) }],
      });
    }),
  'only test': () => it.only('late test', fail),
  'only suite': () => describe.only('late suite', fail),
  'slow test': () => it('slow test', () => sleep(2000)),
  'retry that ends beside a run': () =>
    it('late test', async () => {
      await Promise.all([
        retry(1, pass),
        poku('test/__fixtures__/e2e/in-process-not-awaited/healthy', {
          noExit: true,
        }),
      ]);
    }),
  'passing test': () => it('late test', pass),
  'hanging test': () => it('hanging test', () => new Promise(() => {})),
  'test that clears the exit code': () => {
    process.exitCode = 1;

    return it('late test', async () => {
      await pass();
      process.exitCode = 0;
    });
  },
  'test that fakes the ticks': () => {
    process.nextTick = () => {};

    return it('late test', pass);
  },
  'test beside an open timer': () => {
    setTimeout(() => {}, 2000);

    return it('late test', pass);
  },
  'exiting test': () =>
    it('late test', async () => {
      await pass();
      process.exit(1);
    }),
};

scenarios[process.env.SCENARIO!]();

import { strict as nodeAssert } from 'node:assert';
import { env } from 'node:process';
import { describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import {
  failAssertion,
  failNodeAssertion,
  insideTest,
  throwNativeError,
} from './failures.js';

const { CAPTURE_SCENARIO: scenario = '', CAPTURE_FAILURE: failure = '' } = env;

const failures: Record<string, () => unknown> = {
  'suite-assertion': () => describe('suite', failAssertion),
  'suite-node-assertion': () => describe('suite', failNodeAssertion),
  'suite-native-error': () => describe('suite', throwNativeError),
  'suite-test': () => describe('suite', () => it('test', failAssertion)),
  'nested-suite': () =>
    describe('suite', () => describe('nested suite', failAssertion)),
  'test-suite': () => it('test', () => describe('suite', failAssertion)),
  'test-node-assertion': () => it('test', failNodeAssertion),
  'swallowed-retry': async () => {
    try {
      await retry(2, throwNativeError);
    } catch {}
  },
  'exhausted-retry': async () => {
    await retry(1, () => describe('suite', failAssertion));
    it('later test', () => {});
  },
};

const discard = async (run: () => unknown) => {
  const { status } = await captureAssertions(run);

  nodeAssert.strictEqual(status, 'failed');
};

const scenarios: Record<string, () => unknown> = {
  direct: () => insideTest(failures[failure]),
  report: () =>
    insideTest(async () => {
      (await captureAssertions(failures[failure])).report();
    }),
  empty: async () => {
    for (const _ of Object.values(failures)) await insideTest(() => {});
  },
  discard: async () => {
    for (const run of Object.values(failures))
      await insideTest(() => discard(run));
  },
};

await scenarios[scenario]();

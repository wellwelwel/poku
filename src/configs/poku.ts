import type {
  Global,
  ReporterPlugin,
  Runtime,
  States,
  Timespan,
} from '../@types/poku.js';
import { env } from 'node:process';
import { envToRegExp } from '../parsers/escape-regexp.js';
import { getRuntime } from '../parsers/get-runtime.js';
import { reporter } from '../services/reporter.js';
import {
  assertionCapture,
  peekAssertionCapture,
  peekOriginCapture,
} from './assertion-capture.js';
import { cwd } from './cwd.js';
import { getSharedState } from './shared-state.js';

export const states = getSharedState<States>('states', {
  isSinglePath: undefined,
});

export const timespan = getSharedState<Timespan>('timespan', {
  started: undefined!,
  finished: undefined!,
  duration: 0,
});

export const errorHoist = getSharedState('errorHoist', {
  depth: 0,
  failed: false,
  failures: 0,
});

export const VERSION = '0.0.0-placeholder';

export const deepOptions = getSharedState<string[]>('deepOptions', []);

export const activeRuns = getSharedState('activeRuns', { count: 0 });

export const GLOBAL = getSharedState<Global>('GLOBAL', {
  cwd,
  configs: {
    filter: undefined,
    exclude: undefined,
    concurrency: undefined,
    timeout: undefined,
    sequential: undefined,
    quiet: undefined,
    debug: undefined,
    failFast: undefined,
    isolation: undefined,
    deno: undefined,
    noExit: undefined,
    reporter: undefined,
    beforeEach: undefined,
    afterEach: undefined,
    testNamePattern: envToRegExp(env.POKU_TEST_NAME_PATTERN),
    testSkipPattern: envToRegExp(env.POKU_TEST_SKIP_PATTERN),
  },
  configFile: undefined,
  configsFromFile: Object.create(null),
  reporter:
    reporter[
      env.POKU_REPORTER && env.POKU_REPORTER in reporter
        ? env.POKU_REPORTER
        : 'poku'
    ](),
  envFile: undefined,
  runtime: (env.POKU_RUNTIME || getRuntime()) as Runtime,
  runAsOnly: false,
});

export const initialReporter = getSharedState(
  'initialReporter',
  GLOBAL.reporter
);

export const inProcessReporters = getSharedState<ReturnType<ReporterPlugin>[]>(
  'inProcessReporters',
  []
);

export const peekErrorHoist = (): typeof errorHoist => {
  if (!assertionCapture.storage) return errorHoist;

  return peekAssertionCapture()?.errorHoist ?? errorHoist;
};

export const isInsideDescribe = (): boolean => {
  if (errorHoist.depth > 0) return true;

  let capture = peekOriginCapture();

  while (capture?.errorHoist.depth === 0) capture = capture.parent;

  return capture !== undefined;
};

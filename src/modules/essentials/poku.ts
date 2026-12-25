import type { Code } from '../../@types/code.js';
import type { InProcessFile } from '../../@types/in-process-file.js';
import type { PokuPlugin, Teardown } from '../../@types/plugin.js';
import type { Configs, PluginContext, Poku } from '../../@types/poku.js';
import { join } from 'node:path';
import { env, hrtime, stdout } from 'node:process';
import { outsideCaptures } from '../../configs/assertion-capture.js';
import {
  inProcessFiles,
  peekInProcessFile,
} from '../../configs/in-process-file.js';
import {
  activeRuns,
  GLOBAL,
  initialReporter,
  timespan,
} from '../../configs/poku.js';
import { results } from '../../configs/results.js';
import { failCurrentRetry } from '../../configs/retry.js';
import { hrtimeToMs } from '../../parsers/time.js';
import { runTests } from '../../services/run-tests.js';
import { runTotals } from '../../services/run-totals.js';
import { exit } from '../helpers/exit.js';
import { listFiles } from '../helpers/list-files.js';

export const onSigint = () => {
  stdout.write('\u001B[?25h');
};

process.once('SIGINT', onSigint);

const keepsNoExit = (initialNoExit: boolean | undefined) =>
  GLOBAL.configs.noExit || (inProcessFiles.length > 0 && initialNoExit);

const cleanUp = async (teardowns: Teardown[]): Promise<void> => {
  while (teardowns.length > 0) await teardowns.shift()?.();
};

const run = async (
  targetPaths: string | string[],
  configs?: Configs,
  callingFile?: InProcessFile,
  nestedTeardowns?: Teardown[]
): Promise<Code | undefined> => {
  if (configs) GLOBAL.configs = { ...GLOBAL.configs, ...configs };

  env.POKU_RUNTIME = GLOBAL.runtime;

  if (typeof GLOBAL.configs.reporter === 'string')
    env.POKU_REPORTER = GLOBAL.configs.reporter;

  timespan.started = new Date();

  const start = hrtime();
  const paths: string[] = Array.prototype.concat(targetPaths);
  const showLogs = !GLOBAL.configs.quiet;
  const { reporter: plugin, noExit } = GLOBAL.configs;
  const { cwd } = GLOBAL;

  if (typeof plugin === 'function') {
    GLOBAL.reporter = plugin(GLOBAL.configs);
  } else if (typeof plugin === 'string' && plugin !== 'poku') {
    const { reporter } = await import('../../services/reporter.js');

    if (plugin in reporter) GLOBAL.reporter = reporter[plugin]();
  } else if (plugin === 'poku' && (callingFile || activeRuns.count === 1)) {
    GLOBAL.reporter = callingFile?.reporter ?? initialReporter;
  }

  const plugins = GLOBAL.configs.plugins;
  let runReporter = outsideCaptures(() => GLOBAL.reporter);
  let pluginContext: PluginContext | undefined;
  let fileDiscoverer: PokuPlugin['discoverFiles'];
  let teardowns = nestedTeardowns;

  if (plugins?.length) {
    const context: PluginContext = {
      configs: GLOBAL.configs,
      runtime: GLOBAL.runtime,
      cwd: GLOBAL.cwd,
      configFile: GLOBAL.configFile,
      runAsOnly: GLOBAL.runAsOnly,
      results,
      timespan,
      reporter: runReporter,
    };

    pluginContext = context;
    teardowns ??= [];

    for (const plugin of plugins) {
      if (!fileDiscoverer && plugin.discoverFiles)
        fileDiscoverer = plugin.discoverFiles;

      if (plugin.setup) await plugin.setup(context);

      teardowns.push(() => plugin.teardown?.(context));

      if (callingFile?.nestedRunsStopped) return;
    }
  }

  const testFiles = fileDiscoverer
    ? await fileDiscoverer(paths, pluginContext!)
    : (
        await Promise.all(
          paths.map((dir) => listFiles(join(cwd, dir), GLOBAL.configs))
        )
      ).flat(1);

  if (pluginContext) runReporter = outsideCaptures(() => GLOBAL.reporter);
  if (callingFile?.nestedRunsStopped) return;
  if (showLogs) GLOBAL.reporter.onRunStart();

  const result = await runTests(testFiles, runReporter, callingFile);

  if (callingFile?.nestedRunsStopped) return;

  const code: Code = result ? 0 : 1;
  const end = hrtime(start);
  const total = hrtimeToMs(end);

  timespan.duration = total;
  timespan.finished = new Date();

  if (showLogs) GLOBAL.reporter.onRunResult(runTotals(code));

  if (!keepsNoExit(noExit)) {
    const { exitCode } = process;

    exit(code, GLOBAL.configs.quiet);

    if (callingFile && (code === 0 || failCurrentRetry()))
      process.exitCode = exitCode;
  }

  if (teardowns) await cleanUp(teardowns);
  if (keepsNoExit(noExit)) return code;
};

const runNested = async (
  targetPaths: string | string[],
  configs: Configs | undefined,
  callingFile: InProcessFile
): Promise<Code | undefined> => {
  const teardowns: Teardown[] = [];

  try {
    return await run(targetPaths, configs, callingFile, teardowns);
  } finally {
    while (teardowns.length > 0) await cleanUp(teardowns).catch(() => {});
  }
};

export const poku = (async (
  targetPaths: string | string[],
  configs?: Configs
): Promise<Code | undefined> => {
  const callingFile = peekInProcessFile();

  if (callingFile?.nestedRunsStopped) return callingFile.refuseNestedRun();

  activeRuns.count++;

  try {
    if (callingFile)
      return await callingFile.startNestedRun(() =>
        runNested(targetPaths, configs, callingFile)
      );

    return await run(targetPaths, configs);
  } finally {
    activeRuns.count--;
  }
}) as Poku;

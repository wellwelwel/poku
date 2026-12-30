import type { Code } from '../../@types/code.js';
import type { InProcessFile } from '../../@types/in-process-file.js';
import type { PokuPlugin } from '../../@types/plugin.js';
import type { Configs, PluginContext, Poku } from '../../@types/poku.js';
import { join } from 'node:path';
import { argv, env, hrtime, stdout } from 'node:process';
import { outsideCaptures } from '../../configs/assertion-capture.js';
import {
  isLeftBehind,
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
import { SNAPSHOT_EXTENSION } from '../../configs/snapshot-extension.js';
import { hrtimeToMs } from '../../parsers/time.js';
import { runTests } from '../../services/run-tests.js';
import { runTotals } from '../../services/run-totals.js';
import { exit } from '../helpers/exit.js';
import { listFiles } from '../helpers/list-files.js';

export const onSigint = () => {
  stdout.write('\u001B[?25h');
};

process.once('SIGINT', onSigint);

const exitRun = (code: Code, callingFile?: InProcessFile): void => {
  const { exitCode } = process;

  exit(code, GLOBAL.configs.quiet);

  if (callingFile && (code === 0 || failCurrentRetry()))
    process.exitCode = exitCode;
};

const run = async (
  targetPaths: string | string[],
  configs?: Configs,
  callingFile?: InProcessFile
): Promise<Code | undefined> => {
  if (configs) GLOBAL.configs = { ...GLOBAL.configs, ...configs };

  env.POKU_RUNTIME = GLOBAL.runtime;

  if (typeof GLOBAL.configs.reporter === 'string')
    env.POKU_REPORTER = GLOBAL.configs.reporter;
  if (argv.includes('--updateSnapshot')) env.POKU_UPDATE_SNAPSHOT = 'true';

  timespan.started = new Date();

  const start = hrtime();
  const paths: string[] = Array.prototype.concat(targetPaths);
  const showLogs = !GLOBAL.configs.quiet;
  const { reporter: plugin } = GLOBAL.configs;
  const { cwd } = GLOBAL;

  if (typeof plugin === 'function') {
    GLOBAL.reporter = plugin(GLOBAL.configs);
  } else if (typeof plugin === 'string' && plugin !== 'poku') {
    const { reporter } = await import('../../services/reporter.js');

    if (plugin in reporter) GLOBAL.reporter = reporter[plugin]();
  } else if (plugin === 'poku' && !callingFile && activeRuns.count === 1) {
    GLOBAL.reporter = initialReporter;
  }

  const plugins = GLOBAL.configs.plugins;
  let runReporter = outsideCaptures(() => GLOBAL.reporter);
  let pluginContext: PluginContext | undefined;
  let fileDiscoverer: PokuPlugin['discoverFiles'];

  if (plugins?.length) {
    pluginContext = {
      configs: GLOBAL.configs,
      runtime: GLOBAL.runtime,
      cwd: GLOBAL.cwd,
      configFile: GLOBAL.configFile,
      runAsOnly: GLOBAL.runAsOnly,
      results,
      timespan,
      reporter: runReporter,
    };

    for (const plugin of plugins) {
      if (!fileDiscoverer && plugin.discoverFiles)
        fileDiscoverer = plugin.discoverFiles;

      if (plugin.setup) await plugin.setup(pluginContext);
    }
  }

  const foundFiles = fileDiscoverer
    ? await fileDiscoverer(paths, pluginContext!)
    : (
        await Promise.all(
          paths.map((dir) => listFiles(join(cwd, dir), GLOBAL.configs))
        )
      ).flat(1);
  const isSnapshot = (file: string) => file.endsWith(SNAPSHOT_EXTENSION);
  const testFiles = foundFiles.some(isSnapshot)
    ? foundFiles.filter((file) => !isSnapshot(file))
    : foundFiles;

  if (pluginContext) runReporter = outsideCaptures(() => GLOBAL.reporter);

  let result = false;

  if (!isLeftBehind(callingFile)) {
    if (showLogs) GLOBAL.reporter.onRunStart();

    result = await runTests(testFiles, runReporter, callingFile);
  }

  const code: Code = result ? 0 : 1;
  const end = hrtime(start);
  const total = hrtimeToMs(end);

  if (!isLeftBehind(callingFile)) {
    timespan.duration = total;
    timespan.finished = new Date();

    if (showLogs) GLOBAL.reporter.onRunResult(runTotals(code));
    if (!GLOBAL.configs.noExit) exitRun(code, callingFile);
  }

  if (plugins?.length && pluginContext) {
    for (const plugin of plugins)
      if (plugin.teardown) await plugin.teardown(pluginContext);
  }

  if (GLOBAL.configs.noExit || isLeftBehind(callingFile)) return code;
};

export const poku = (async (
  targetPaths: string | string[],
  configs?: Configs
): Promise<Code | undefined> => {
  const callingFile = peekInProcessFile();

  if (callingFile) callingFile.startNestedRun();
  else activeRuns.count++;

  try {
    return await run(targetPaths, configs, callingFile);
  } finally {
    if (callingFile) callingFile.endNestedRun();
    else if (--activeRuns.count === 0) activeRuns.hasFailedRun = false;
  }
}) as Poku;

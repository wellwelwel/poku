import type { StdioOptions } from 'node:child_process';
import type { InProcessFile, OuterTests } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { spawn } from 'node:child_process';
import { relative } from 'node:path';
import { hrtime } from 'node:process';
import { deepOptions, GLOBAL } from '../configs/poku.js';
import { runner } from '../parsers/get-runner.js';
import { timeoutMessage } from '../parsers/output.js';
import { hrtimeToMs } from '../parsers/time.js';
import { afterEach, beforeEach, finishStoppedFile } from './each.js';
import { reportFileResult } from './run-test-common.js';

const STDIO_IPC: StdioOptions = ['inherit', 'pipe', 'pipe', 'ipc'];
const STDIO_DEFAULT: StdioOptions = ['inherit', 'pipe', 'pipe'];

export const runTestFile = async (
  path: string,
  runReporter?: ReturnType<ReporterPlugin>,
  callingFile?: InProcessFile,
  outerTests?: OuterTests
): Promise<boolean> => {
  const { configs } = GLOBAL;

  if (configs.isolation === 'none') {
    const { runTestInProcess } = await import('./run-test-in-process.js');
    return runTestInProcess(path, runReporter, callingFile, outerTests);
  }

  const { cwd, reporter } = GLOBAL;
  const runtimeOptions = runner(path);
  let command = [...runtimeOptions, path, ...deepOptions];

  const plugins = configs.plugins;
  if (plugins?.length) {
    for (const plugin of plugins)
      if (plugin.runner) {
        command = plugin.runner(command, path);
        break;
      }
  }

  const runtime = command.shift()!;
  const file = relative(cwd, path);
  const showLogs = !configs.quiet;
  const outputChunks: string[] = [];
  let outputSize = 0;

  const stdOut = (data: string) => {
    if (outputSize < 10_485_760) {
      outputChunks.push(data);
      outputSize += data.length;
    }
  };

  const start = hrtime();
  let end: ReturnType<typeof hrtime>;

  if (!(await beforeEach(file))) return false;
  if (callingFile?.nestedRunsStopped) return finishStoppedFile(file, configs);

  reporter.onFileStart({
    path: {
      relative: file,
      absolute: path,
    },
  });

  return new Promise((resolve) => {
    const child = spawn(runtime, command, {
      stdio: plugins?.some((plugin) => plugin.ipc) ? STDIO_IPC : STDIO_DEFAULT,
      shell: false,
    });

    child.stdout!.setEncoding('utf8');
    child.stderr!.setEncoding('utf8');
    child.stdout!.on('data', stdOut);
    child.stderr!.on('data', stdOut);

    callingFile?.nestedRuns?.processes.add(child);

    if (plugins?.length) {
      for (const plugin of plugins)
        if (plugin.onTestProcess) plugin.onTestProcess(child, path);
    }

    let timedOut = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;

    if (configs.timeout) {
      killTimer = setTimeout(() => {
        timedOut = true;
        outputChunks.push(timeoutMessage(configs.timeout!));

        setTimeout(() => child.kill('SIGTERM'), 250);
      }, configs.timeout);
    }

    child.on('close', async (code) => {
      if (killTimer) clearTimeout(killTimer);

      callingFile?.nestedRuns?.processes.delete(child);

      if (callingFile?.nestedRunsStopped) {
        resolve(finishStoppedFile(file, configs));
        return;
      }

      end = hrtime(start);

      const result = timedOut ? false : code === 0;

      if (showLogs)
        reportFileResult({
          reporter,
          file,
          path,
          outputChunks,
          result,
          end,
          debug: configs.debug,
        });

      if (!(await afterEach(file))) {
        resolve(false);
        return;
      }

      resolve(result);
    });

    child.on('error', (err) => {
      if (killTimer) clearTimeout(killTimer);

      end = hrtime(start);

      const total = hrtimeToMs(end);

      if (showLogs) console.error(`Failed to start test: ${path}`, err);

      reporter.onFileResult({
        status: false,
        path: {
          relative: file,
          absolute: path,
        },
        duration: total,
      });

      resolve(false);
    });
  });
};

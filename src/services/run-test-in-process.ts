import type { InProcessFile, OuterTests } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { AssertionError } from 'node:assert';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { relative } from 'node:path';
import process from 'node:process';
import { clearTimeout, setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { outsideCaptures } from '../configs/assertion-capture.js';
import { peekOuterTests } from '../configs/in-process-file.js';
import { loadedFiles } from '../configs/loaded-files.js';
import { GLOBAL } from '../configs/poku.js';
import { timeoutMessage } from '../parsers/output.js';
import { afterEach, beforeEach, finishStoppedFile } from './each.js';
import {
  closeInProcessFile,
  openInProcessFile,
  waitForNestedRuns,
  waitForStop,
} from './in-process-file.js';
import { failPendingReruns } from './retry.js';
import { reportFileResult } from './run-test-common.js';

const clearCachedFile = (url: URL): void => {
  const require = createRequire(url);

  Reflect.deleteProperty(require.cache, require.resolve(fileURLToPath(url)));
};

const loadFile = (path: string): Promise<unknown> => {
  const url = pathToFileURL(path);
  const { href } = url;

  if (loadedFiles.urls.has(href)) clearCachedFile(url);

  loadedFiles.urls.add(href);
  loadedFiles.count++;

  return import(`${href}?t=${loadedFiles.count}`);
};

const mockProcess = (outputChunks: string[]) => {
  const captureChunk = (
    chunk: string | Uint8Array,
    encodingOrCallback?: BufferEncoding | ((error?: Error | null) => void),
    callback?: (error?: Error | null) => void
  ): boolean => {
    outputChunks.push(
      typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString()
    );

    const onFlushed =
      typeof encodingOrCallback === 'function' ? encodingOrCallback : callback;

    if (onFlushed) process.nextTick(onFlushed);

    return true;
  };

  process.stdout.write = captureChunk;
  process.stderr.write = captureChunk;
};

export const runTestInProcess = async (
  path: string,
  runReporter: ReturnType<ReporterPlugin> = GLOBAL.reporter,
  callingFile?: InProcessFile,
  outerTests: OuterTests = peekOuterTests()
): Promise<boolean> => {
  const inProcessFile = openInProcessFile(runReporter, callingFile, outerTests);
  const { cwd, configs, reporter } = GLOBAL;
  const file = relative(cwd, path);
  const showLogs = !configs.quiet;
  const outputChunks: string[] = [];
  const start = process.hrtime();

  if (!(await beforeEach(file))) {
    closeInProcessFile(inProcessFile);
    return false;
  }

  if (callingFile?.nestedRunsStopped) return finishStoppedFile(file, configs);

  mockProcess(outputChunks);
  reporter.onFileStart({
    path: {
      relative: file,
      absolute: path,
    },
  });

  inProcessFile.started = true;

  const { timeout } = configs;

  let killTimer: ReturnType<typeof setTimeout> | undefined;
  let result = true;

  try {
    const testPromise = outsideCaptures(() => loadFile(path));

    if (timeout)
      killTimer = setTimeout(
        () => inProcessFile.stop(timeoutMessage(timeout)),
        timeout
      );

    if (timeout || callingFile)
      await Promise.race([testPromise, waitForStop(inProcessFile)]);
    else await testPromise;
  } catch (error) {
    if (!(error instanceof AssertionError)) {
      const formatted =
        error instanceof Error ? (error.stack ?? error.message) : String(error);
      outputChunks.push(`${formatted}\n`);
    }

    result = false;
  }

  if (inProcessFile.nestedRuns?.active.size) {
    if (process.exitCode) result = false;

    process.exitCode = 0;

    await waitForNestedRuns(inProcessFile.nestedRuns);
  }

  if (killTimer) clearTimeout(killTimer);
  if (inProcessFile.nestedRunsStopped) await sleep(0);
  if (callingFile?.nestedRunsStopped) return finishStoppedFile(file, configs);

  if (inProcessFile.stopMessage) {
    outputChunks.push(inProcessFile.stopMessage);
    result = false;
  }

  failPendingReruns();

  if (process.exitCode) result = false;

  closeInProcessFile(inProcessFile);

  const end = process.hrtime(start);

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

  if (!(await afterEach(file))) return false;

  return result;
};

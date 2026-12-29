import type { RunOrigin } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { AssertionError } from 'node:assert';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { relative } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { outsideCaptures } from '../configs/assertion-capture.js';
import { isLeftBehind, peekRunOrigin } from '../configs/in-process-file.js';
import { loadedFiles } from '../configs/loaded-files.js';
import { GLOBAL } from '../configs/poku.js';
import { markAsReported } from '../configs/reported-assertions.js';
import { timeoutMessage } from '../parsers/output.js';
import { afterEach, beforeEach } from './each.js';
import { failFile, keepFailure, openInProcessFile } from './in-process-file.js';
import {
  handOverBlocks,
  hasOpenWork,
  waitForOpenWork,
  waitForReaction,
} from './in-process-work.js';
import { failPendingRetries } from './retry.js';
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

const withinLimit = (
  promise: Promise<unknown>,
  timeLimit: Promise<never> | undefined
): Promise<unknown> =>
  timeLimit ? Promise.race([promise, timeLimit]) : promise;

export const runTestInProcess = async (
  path: string,
  runReporter: ReturnType<ReporterPlugin> = GLOBAL.reporter,
  origin: RunOrigin = peekRunOrigin()
): Promise<boolean> => {
  const { callingFile } = origin;

  if (isLeftBehind(callingFile)) return false;

  const { cwd, configs, reporter } = GLOBAL;
  const file = relative(cwd, path);
  const inProcessFile = openInProcessFile(file, runReporter, origin);
  const start = process.hrtime();

  if (!(await beforeEach(file))) {
    inProcessFile.close();

    return false;
  }

  if (isLeftBehind(callingFile)) {
    await afterEach(file, configs);

    return false;
  }

  const { outputChunks } = inProcessFile;
  const showLogs = !configs.quiet;

  mockProcess(outputChunks);
  reporter.onFileStart({
    path: {
      relative: file,
      absolute: path,
    },
  });

  inProcessFile.started = true;

  let timedOut = false;
  let killTimer: ReturnType<typeof setTimeout> | undefined;
  let timeLimit: Promise<never> | undefined;

  const recordError = (error: unknown): void => {
    if (timedOut) outputChunks.push(timeoutMessage(configs.timeout!));
    else if (!(error instanceof AssertionError) || markAsReported(error)) {
      const formatted =
        error instanceof Error ? (error.stack ?? error.message) : String(error);
      outputChunks.push(`${formatted}\n`);
    }

    failFile(inProcessFile);
  };

  try {
    const testPromise = outsideCaptures(() => loadFile(path));

    if (configs.timeout) {
      timeLimit = new Promise((_, reject) => {
        killTimer = setTimeout(() => {
          timedOut = true;
          reject(
            new Error(`Timeout: test file exceeded ${configs.timeout}ms limit`)
          );
        }, configs.timeout);
      });
    }

    await withinLimit(testPromise, timeLimit);
  } catch (error) {
    recordError(error);
  }

  await waitForReaction();

  if (hasOpenWork(inProcessFile) && !timedOut && !isLeftBehind(callingFile)) {
    keepFailure(inProcessFile);

    await withinLimit(waitForOpenWork(inProcessFile), timeLimit).catch(
      recordError
    );
  }

  const isReported = !isLeftBehind(callingFile);

  if (isReported) failPendingRetries();
  if (process.exitCode) failFile(inProcessFile);
  if (!timedOut) handOverBlocks(inProcessFile);
  if (killTimer) clearTimeout(killTimer);

  inProcessFile.close();

  const end = process.hrtime(start);
  const result = !inProcessFile.failed;

  if (showLogs && isReported)
    reportFileResult({
      reporter,
      file,
      path,
      outputChunks,
      result,
      end,
      debug: configs.debug,
    });

  if (!(await afterEach(file, configs))) return false;

  return result;
};

import type { InProcessFile } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { relative } from 'node:path';
import { exit } from 'node:process';
import {
  isLeftBehind,
  noteFailedRun,
  peekRunOrigin,
} from '../configs/in-process-file.js';
import { deepOptions, GLOBAL } from '../configs/poku.js';
import { results } from '../configs/results.js';
import { hasOnly } from '../parsers/get-arg.js';
import { availableParallelism } from '../polyfills/os.js';
import { hr, log } from '../services/write.js';
import { format } from './format.js';
import { runTestFile } from './run-test-file.js';

const { cwd } = GLOBAL;

if (hasOnly) deepOptions.push('--only');

export const runTests = (
  files: string[],
  runReporter?: ReturnType<ReporterPlugin>,
  callingFile?: InProcessFile
): Promise<boolean> => {
  let allPassed = true;
  let activeTests = 0;
  let nextIndex = 0;
  let resolveDone: (value: boolean) => void;

  const { configs } = GLOBAL;
  const showLogs = !configs.quiet;
  const origin =
    callingFile || configs.isolation === 'none'
      ? peekRunOrigin(callingFile)
      : undefined;
  const failFastError = `  ${format('ℹ').fail()} ${format('failFast').bold()} is enabled`;
  const totalFiles = files.length;
  const concurrency: number = (() => {
    if (configs.sequential || configs.isolation === 'none') return 1;
    const limit = configs.concurrency ?? availableParallelism();
    return limit <= 0 ? totalFiles || 1 : limit;
  })();

  const done = new Promise<boolean>((resolve) => {
    resolveDone = (passed: boolean) => {
      resolve(passed);
    };
  });

  const runNext = async () => {
    if (nextIndex >= totalFiles && activeTests === 0) {
      resolveDone(allPassed);
      return;
    }

    if (nextIndex >= totalFiles) return;

    const filePath = files[nextIndex++];

    activeTests++;

    const testPassed = await runTestFile(filePath, runReporter, origin);

    allPassed &&= testPassed;

    const isReported = !isLeftBehind(callingFile);

    if (isReported && testPassed) ++results.passed;
    else if (isReported) {
      ++results.failed;
      noteFailedRun(callingFile);

      if (configs.failFast) {
        if (showLogs) {
          hr();
          console.error(failFastError);
          log(
            `\n    ${format('File:').bold()} ${format(`./${relative(cwd, filePath)}`).fail()}`
          );
          hr();
        }

        exit(1);
      }
    }

    activeTests--;

    runNext();
  };

  for (let i = 0; i < concurrency; i++) runNext();

  return done;
};

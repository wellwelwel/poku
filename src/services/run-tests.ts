import type { InProcessFile } from '../@types/in-process-file.js';
import type { ReporterPlugin } from '../@types/poku.js';
import { relative } from 'node:path';
import process, { exit } from 'node:process';
import { peekOuterTests } from '../configs/in-process-file.js';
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
  const outerTests =
    configs.isolation === 'none' ? peekOuterTests() : undefined;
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

    const testPassed = await runTestFile(
      filePath,
      runReporter,
      callingFile,
      outerTests
    );

    if (callingFile?.nestedRunsStopped) nextIndex = totalFiles;
    else if (testPassed) ++results.passed;
    else {
      ++results.failed;
      allPassed = false;

      if (configs.failFast) {
        if (showLogs) {
          hr();
          console.error(failFastError);
          log(
            `\n    ${format('File:').bold()} ${format(`./${relative(cwd, filePath)}`).fail()}`
          );
          hr();
        }

        if (!callingFile) exit(1);

        nextIndex = totalFiles;
        process.exitCode = 1;
      }
    }

    activeTests--;

    runNext();
  };

  for (let i = 0; i < concurrency; i++) runNext();

  return done;
};

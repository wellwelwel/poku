import process from 'node:process';
import { runner } from '../../src/parsers/get-runner.js';
import { ext, inspectCLI, inspectPoku, stripAnsi } from './capture-cli.test.js';
import { runFixture } from './run-fixture.test.js';

export const fixtures = 'test/__fixtures__/e2e/in-process-nested-run';

export const readSummaries = (output: string) =>
  output.match(/PASS › \d+ +FAIL › \d+/g);

export const readFailedFiles = (output: string) =>
  output.match(/(?<=\d+\) .*)\w+(?=\.test\.)/g);

export const readReturnedValue = (output: string) =>
  output.match(/^returned (.*)$/m)?.[1];

export const runCaller = (scenario: string, isolation: string) =>
  runFixture(
    'in-process-nested-run/caller/caller',
    `--isolation=${isolation}`,
    { SCENARIO: scenario }
  );

export const runScenario = async (scenario: string, options: string) => {
  const { exitCode, stdout, stderr } = await inspectPoku(options, {
    env: { ...process.env, SCENARIO: scenario },
  });

  return { exitCode, output: stripAnsi(stdout + stderr) };
};

export const runInProcess = (scenario: string, options: string) =>
  runScenario(scenario, `--isolation=none ${options}`);

export const runScript = async (runs: string, scenario: string) => {
  const { exitCode, stdout } = await inspectCLI(
    [...runner(`_.${ext}`), `${fixtures}/runs.${ext}`, runs].join(' '),
    { env: { ...process.env, SCENARIO: scenario } }
  );

  return { exitCode, output: stripAnsi(stdout) };
};

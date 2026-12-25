import process from 'node:process';
import { runner } from '../../src/parsers/get-runner.js';
import { ext, inspectCLI, inspectPoku, stripAnsi } from './capture-cli.test.js';

export const fixtures = 'test/__fixtures__/e2e/in-process-nested-run';

export const readSummaries = (output: string) =>
  output.match(/PASS › \d+ +FAIL › \d+/g);

export const readReturnedValue = (output: string) =>
  output.match(/^returned (.*)$/m)?.[1];

export const runInProcess = async (scenario: string, options: string) => {
  const { exitCode, stdout } = await inspectPoku(
    `--isolation=none ${options}`,
    { env: { ...process.env, SCENARIO: scenario } }
  );

  return { exitCode, output: stripAnsi(stdout) };
};

export const runScript = async (
  runs: string,
  scenario: string,
  env?: Record<string, string>
) => {
  const { stdout } = await inspectCLI(
    [...runner(`_.${ext}`), `${fixtures}/runs.${ext}`, runs].join(' '),
    { env: { ...process.env, ...env, SCENARIO: scenario } }
  );

  return stripAnsi(stdout);
};

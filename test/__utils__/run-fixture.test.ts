import { basename } from 'node:path';
import process from 'node:process';
import { ext, inspectPoku, stripAnsi } from './capture-cli.test.js';
import { reportLines } from './report-lines.test.js';

export const runFixture = async (
  fixture: string,
  options: string,
  env: Record<string, string>
) => {
  const { exitCode, stdout, stderr } = await inspectPoku(
    `test/__fixtures__/e2e/${fixture}.test.${ext} --debug ${options}`,
    { env: { ...process.env, ...env } }
  );
  const fileOutput = stdout.slice(stdout.indexOf(`${basename(fixture)}.test`));
  const nativeErrors = stripAnsi(stdout + stderr).match(
    /error: native failure/gi
  );

  return {
    exitCode,
    events: reportLines(fileOutput).filter((line) => /[◌●✘✔↻]/.test(line)),
    nativeErrors: nativeErrors?.length ?? 0,
  };
};

import { ext, inspectPoku } from './capture-cli.test.js';
import { reportLines } from './report-lines.test.js';

export const runCaptureFixture = async (
  fixture: string,
  isolation: string,
  env: Record<string, string>
) => {
  const { exitCode, stdout, stderr } = await inspectPoku(
    `test/__fixtures__/integration/assertion-capture/${fixture}.test.${ext} --debug --isolation=${isolation}`,
    { env: { ...process.env, ...env } }
  );
  const fileOutput = stdout.slice(stdout.indexOf(`${fixture}.test`));
  const nativeErrors = (stdout + stderr).match(/error: native failure/gi);

  return {
    exitCode,
    events: reportLines(fileOutput).filter((line) => /[◌●✘✔↻]/.test(line)),
    nativeErrors: nativeErrors?.length ?? 0,
  };
};

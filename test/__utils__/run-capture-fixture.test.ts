import { runFixture } from './run-fixture.test.js';

export const runCaptureFixture = (
  fixture: string,
  isolation: string,
  env: Record<string, string>
) =>
  runFixture(`assertion-capture/${fixture}`, `--isolation=${isolation}`, env);

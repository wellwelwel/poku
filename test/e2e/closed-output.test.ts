import { strict as nodeAssert } from 'node:assert';
import { spawn } from 'node:child_process';
import process from 'node:process';
import { ext } from '../__utils__/capture-cli.test.js';
import { describe, it } from '../../src/modules/index.js';
import { runner } from '../../src/parsers/get-runner.js';

const fixture = `test/__fixtures__/e2e/closed-output/prints-later.test.${ext}`;

const runWithoutOutput = (args: string[], env = process.env) =>
  new Promise<number | null>((resolve) => {
    const [runtime, ...runtimeOptions] = runner(`_.${ext}`);
    const child = spawn(runtime, [...runtimeOptions, ...args], {
      env,
      timeout: 15000,
    });

    child.stdout.destroy();
    child.stderr.destroy();
    child.on('exit', resolve);
  });

await describe('Processes whose output is closed', async () => {
  await it('a test file runs to its end', async () => {
    const exitCode = await runWithoutOutput([fixture]);

    nodeAssert.strictEqual(exitCode, 2);
  });

  await it('a test file runs to its end with POKU_RUNTIME set to another runtime', async () => {
    const exitCode = await runWithoutOutput([fixture], {
      ...process.env,
      POKU_RUNTIME: 'bun',
    });

    nodeAssert.strictEqual(exitCode, 2);
  });

  await it('the command line ends with the run', async () => {
    const exitCode = await runWithoutOutput([`src/bin/index.${ext}`, fixture]);

    nodeAssert.strictEqual(exitCode, 1);
  });
});

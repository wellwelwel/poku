import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { stripAnsi } from '../__utils__/capture-cli.test.js';
import { skipUnlessBuilt } from '../__utils__/skip-unless-built.test.js';
import { createEnv } from '../__utils__/snapshot-project.test.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { inspectPoku } from '../../src/modules/plugins.js';

skipUnlessBuilt();

GLOBAL.configs.deno = { allow: ['all'] };

const cwd = 'test/__fixtures__/.temp/file-snapshot-build';
const modules = `${cwd}/poku/lib/modules`;
const importPoku = `import { assert } from './poku/lib/modules/index.js';`;
const requirePoku = `const { assert } = require('./poku/lib/modules/index.cjs');`;

const createProject = async (files: Record<string, string>) => {
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  await cp('lib', `${cwd}/poku/lib`, { recursive: true });
  await cp('package.json', `${cwd}/poku/package.json`);

  for (const [name, content] of Object.entries(files))
    await writeFile(`${cwd}/${name}`, content, 'utf8');
};

const run = async (isolation: string) => {
  const { exitCode, stdout, stderr } = await inspectPoku({
    bin: resolve(cwd, 'poku/lib/bin/index.js'),
    command: `--debug --denoAllow=all --isolation=${isolation}`,
    spawnOptions: { cwd, env: createEnv() },
  });

  return { exitCode, output: stripAnsi(stdout + stderr) };
};

await describe('The published package', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`takes the other snapshots without the module of the ones in files of their own, with ${isolation} isolation`, async () => {
      await createProject({
        'esm.test.mjs': `${importPoku}\nassert.snapshot(1, 'total');`,
        'cjs.test.cjs': `${requirePoku}\nassert.ok(true);`,
      });
      await rm(`${modules}/file-snapshot-assertion.cjs`);

      const { exitCode, output } = await run(isolation);

      assert.strictEqual(exitCode, 0, 'Nothing needs the module');
      assert.match(output, /PASS › 2 +FAIL › 0/, 'Both files need to run');
    });

    await it(`needs only the module of the snapshots in files of their own to take one, with ${isolation} isolation`, async () => {
      await createProject({
        'esm.test.mjs': `${importPoku}\nassert.fileSnapshot('esm', './esm.txt');`,
        'cjs.test.cjs': `${requirePoku}\nassert.fileSnapshot('cjs', './cjs.txt');`,
      });
      await rm(`${modules}/snapshot-assertion.cjs`);

      const { exitCode } = await run(isolation);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(await readFile(`${cwd}/esm.txt`, 'utf8'), 'esm');
      assert.strictEqual(await readFile(`${cwd}/cjs.txt`, 'utf8'), 'cjs');
    });

    await it(`knows in a bundle what the other one took, with ${isolation} isolation`, async () => {
      await createProject({
        'both.test.mjs': `
          import { createRequire } from 'node:module';
          import { assert as esm } from './poku/lib/modules/index.js';

          const require = createRequire(import.meta.url);
          const { assert: cjs } = require('./poku/lib/modules/index.cjs');

          esm.fileSnapshot('esm', './both.txt');
          cjs.fileSnapshot('cjs', './both.txt');
        `,
      });

      const { exitCode, output } = await run(isolation);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ both\.txt was already used in this run/);
      assert.strictEqual(await readFile(`${cwd}/both.txt`, 'utf8'), 'esm');
    });

    await it(`replaces both kinds of snapshot in a new attempt, with ${isolation} isolation`, async () => {
      await createProject({
        'retry.test.mjs': `
          import { assert, retry } from './poku/lib/modules/index.js';

          let attempt = 0;

          await retry(2, () => {
            attempt++;
            assert.snapshot(attempt, 'attempt');
            assert.fileSnapshot(String(attempt), './attempt.txt');
            assert.strictEqual(attempt, 2);
          });
        `,
      });

      const { exitCode } = await run(isolation);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(await readFile(`${cwd}/attempt.txt`, 'utf8'), '2');
      assert.match(
        await readFile(`${cwd}/__snapshots__/retry.test.mjs.snap`, 'utf8'),
        /exports\[`attempt`\] = `2`;/
      );
    });

    await it(`refuses a file in a hook of the config file, with ${isolation} isolation`, async () => {
      await createProject({
        'page.test.mjs': `${importPoku}\nassert.ok(true);`,
        'poku.config.js': `${importPoku}

          export default {
            beforeEach: () => assert.fileSnapshot('hook', './hook.txt'),
          };`,
      });

      const files = await readdir(cwd);
      const { exitCode, output } = await run(isolation);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ No test file is running to keep it\./);
      assert.deepStrictEqual(await readdir(cwd), files, 'Nothing is written');
    });
  }
});

await rm(cwd, { recursive: true, force: true });

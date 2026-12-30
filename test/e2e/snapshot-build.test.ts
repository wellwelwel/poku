import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { stripAnsi } from '../__utils__/capture-cli.test.js';
import { skipUnlessBuilt } from '../__utils__/skip-unless-built.test.js';
import { contentOf, createEnv } from '../__utils__/snapshot-project.test.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { inspectPoku } from '../../src/modules/plugins.js';

skipUnlessBuilt();

GLOBAL.configs.deno = { allow: ['all'] };

const cwd = 'test/__fixtures__/.temp/snapshot-build';
const snapshots = `${cwd}/__snapshots__`;
const importPoku = `import { assert, it } from './poku/lib/modules/index.js';`;
const requirePoku = `const { assert, it } = require('./poku/lib/modules/index.cjs');`;
const withoutSnapshots = (loadPoku: string) => `
const listeners = process.listenerCount('exit');
const { assert, describe, it } = ${loadPoku};
const serializers = globalThis[Symbol.for('@pokujs/poku.serializers.v1')];

describe('suite', async () => {
  await it('test', () => {
    assert.strictEqual(process.listenerCount('exit'), listeners, 'no listener');
    assert.strictEqual(serializers.size, 0, 'no serializer');
  });
});
`;

const createProject = async (files: Record<string, string>) => {
  await rm(cwd, { recursive: true, force: true });
  await mkdir(snapshots, { recursive: true });
  await cp('lib', `${cwd}/poku/lib`, { recursive: true });
  await cp('package.json', `${cwd}/poku/package.json`);

  for (const [name, content] of Object.entries(files))
    await writeFile(`${cwd}/${name}`, content, 'utf8');
};

const run = async (options: string, env: Record<string, string> = {}) => {
  const { exitCode, stdout, stderr } = await inspectPoku({
    bin: resolve(cwd, 'poku/lib/bin/index.js'),
    command: `--debug --denoAllow=all ${options}`,
    spawnOptions: { cwd, env: createEnv(env) },
  });

  return { exitCode, output: stripAnsi(stdout + stderr) };
};

await describe('The published package', async () => {
  for (const isolation of ['process', 'none']) {
    await it(`runs without its snapshot module when no file takes one, with ${isolation} isolation`, async () => {
      await createProject({
        'esm.test.mjs': withoutSnapshots(
          `await import('./poku/lib/modules/index.js')`
        ),
        'cjs.test.cjs': withoutSnapshots(
          `require('./poku/lib/modules/index.cjs')`
        ),
      });

      const unreadable = 'not a snapshot file';

      await writeFile(`${snapshots}/esm.test.mjs.snap`, unreadable, 'utf8');
      await rm(`${cwd}/poku/lib/modules/snapshot-assertion.cjs`);

      const { exitCode, output } = await run(`--isolation=${isolation}`);

      if (exitCode !== 0) console.log(output);

      assert.strictEqual(exitCode, 0, 'Nothing needs the module');
      assert.match(output, /PASS › 2 +FAIL › 0/, 'Both files need to run');
      assert.deepStrictEqual(
        await readdir(snapshots),
        ['esm.test.mjs.snap'],
        'Nothing is written'
      );
      assert.strictEqual(
        await readFile(`${snapshots}/esm.test.mjs.snap`, 'utf8'),
        unreadable,
        'What is there stays as it is'
      );
    });

    await it(`needs its snapshot module only when a file takes one, with ${isolation} isolation`, async () => {
      await createProject({
        'esm.test.mjs': `${importPoku}\nassert.snapshot(1, 'total');`,
      });
      await rm(`${cwd}/poku/lib/modules/snapshot-assertion.cjs`);

      const { exitCode, output } = await run(`--isolation=${isolation}`);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /snapshot-assertion\.cjs/);
    });

    await it(`keeps the snapshots that both of its bundles take in a file, with ${isolation} isolation`, async () => {
      await createProject({
        'both.test.mjs': `
          import { createRequire } from 'node:module';
          import { assert as esm } from './poku/lib/modules/index.js';

          const require = createRequire(import.meta.url);
          const { assert: cjs } = require('./poku/lib/modules/index.cjs');

          esm.snapshot('esm', 'first');
          cjs.snapshot('cjs', 'second');
          esm.snapshot('esm', 'third');
        `,
      });

      const { exitCode, output } = await run(`--isolation=${isolation}`);

      if (exitCode !== 0) console.log(output);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(
        (await readFile(`${snapshots}/both.test.mjs.snap`, 'utf8')).match(
          /^exports.*$/gm
        ),
        [
          'exports[`first`] = `"esm"`;',
          'exports[`second`] = `"cjs"`;',
          'exports[`third`] = `"esm"`;',
        ]
      );
    });
  }

  for (const { file, loadPoku } of [
    { file: 'esm.test.mjs', loadPoku: importPoku },
    { file: 'cjs.test.cjs', loadPoku: requirePoku },
  ]) {
    const snapshot = `${snapshots}/${file}.snap`;

    await it(`keeps the snapshot of ${file} in its place when the test replaces process.argv`, async () => {
      await createProject({
        [file]: `${loadPoku}
          process.argv = ['node', 'my-cli', '--help'];
          assert.snapshot(1, 'total');`,
      });

      const { exitCode } = await run('');

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(await readdir(snapshots), [`${file}.snap`]);
      assert.strictEqual(
        await readFile(snapshot, 'utf8'),
        contentOf({ total: '1' })
      );
    });

    await it(`knows the options of ${file} when the test replaces process.argv`, async () => {
      await createProject({
        [file]: `${loadPoku}
          process.argv = ['node', 'my-cli', '--help'];
          it.only('test', () => assert.snapshot(1, 'total'));`,
      });
      await writeFile(snapshot, contentOf({ old: '1', total: '1' }), 'utf8');

      const { output } = await run('--only --updateSnapshot');

      assert.match(output, /✔ total/);
      assert.doesNotMatch(output, /Snapshots not used/);
    });

    await it(`refuses a missing snapshot of ${file} in CI when the test replaces process.env`, async () => {
      await createProject({
        [file]: `${loadPoku}
          process.env = { PATH: process.env.PATH };
          assert.snapshot(1, 'total');`,
      });

      const { exitCode, output } = await run('', { CI: 'true' });

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ total › Missing in .+, and CI does not write/);
      assert.deepStrictEqual(await readdir(snapshots), []);
    });

    await it(`updates the snapshot of ${file} when the test replaces process.env`, async () => {
      await createProject({
        [file]: `${loadPoku}
          process.env = { PATH: process.env.PATH };
          assert.snapshot(2, 'total');`,
      });
      await writeFile(snapshot, contentOf({ total: '1' }), 'utf8');

      const { exitCode } = await run('--updateSnapshot');

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(
        await readFile(snapshot, 'utf8'),
        contentOf({ total: '2' })
      );
    });
  }

  for (const isolation of ['process', 'none'])
    for (const hook of ['beforeEach', 'afterEach'])
      await it(`refuses a snapshot taken in ${hook} of the config file, with ${isolation} isolation`, async () => {
        await createProject({
          'users.test.mjs': `${importPoku}\nassert.ok(true);`,
          'poku.config.js': `${importPoku}

            export default {
              ${hook}: () => assert.snapshot(1, 'total'),
            };`,
        });

        const { exitCode, output } = await run(`--isolation=${isolation}`);

        assert.strictEqual(exitCode, 1, 'Exit code');
        assert.match(
          output,
          /✘ total › No test file is running to keep it\. Take it in a test file, not in a hook of the config file/
        );
        assert.deepStrictEqual(
          await readdir(`${cwd}/poku/lib/bin`),
          await readdir('lib/bin'),
          'Nothing is written inside the package'
        );
        assert.deepStrictEqual(await readdir(snapshots), []);
      });

  if (GLOBAL.runtime !== 'deno')
    await it('refuses a snapshot taken after every file ended', async () => {
      await createProject({
        'late.test.mjs': `${importPoku}\nsetTimeout(() => assert.snapshot(1, 'total'), 100);`,
      });

      const { exitCode, output } = await run('--isolation=none');

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ total › No test file is running to keep it/);
      assert.deepStrictEqual(
        await readdir(snapshots),
        [],
        'Nothing is written'
      );
      assert.deepStrictEqual(
        (await readdir(`${cwd}/poku/lib/bin`)).filter((name) =>
          name.includes('snapshots')
        ),
        [],
        'Nothing is written beside the command'
      );
    });
});

await rm(cwd, { recursive: true, force: true });

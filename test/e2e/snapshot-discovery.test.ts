import { readdir, readFile, writeFile } from 'node:fs/promises';
import {
  ext,
  inspectPoku,
  isBuild,
  stripAnsi,
  watchCLI,
} from '../__utils__/capture-cli.test.js';
import {
  createEnv,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { listFiles } from '../../src/modules/helpers/list-files.js';
import {
  sleep,
  waitForExpectedResult,
} from '../../src/modules/helpers/wait-for.js';
import { isWindows } from '../../src/parsers/os.js';

const project = await createSnapshotProject('discovery');
const { directory } = project;
const testFile = `${directory}/users.test.${ext}`;
const snapshotFile = `${directory}/__snapshots__/users.test.${ext}.snap`;

await project.writeTest('users', `assert.snapshot(1, 'total');`);
await project.run();

await describe('A snapshot file', async () => {
  for (const [situation, options, env] of [
    ['the default filter', '', {}],
    ['a filter that matches it', '--filter=users', {}],
    ['the FILTER variable', '', { FILTER: 'users' }],
  ] as const)
    await it(`is not a test with ${situation}`, async () => {
      const { exitCode, output } = await project.run(options, env);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.match(output, /PASS › 1 +FAIL › 0/, 'Only the test file');
    });

  for (const [situation, command] of [
    ['a filter asks for it', `${directory} --filter=.snap`],
    ['its own path is given', snapshotFile],
  ])
    await it(`is not a test when ${situation}`, async () => {
      const { exitCode, stdout } = await inspectPoku(command, {
        env: createEnv(),
      });

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.doesNotMatch(stripAnsi(stdout), /(PASS|FAIL) ›/, 'No file ran');
    });

  for (const { situation, files, copies } of [
    {
      situation: 'copies the list of files only when it is there',
      files: [testFile, snapshotFile],
      copies: 1,
    },
    {
      situation: 'leaves the list of files alone when it is not there',
      files: [testFile],
      copies: 0,
    },
  ])
    await it(situation, async () => {
      await project.write(
        `run.${ext}`,
        `import { poku } from '../../../../src/modules/index.js';

        let copies = 0;

        class Files extends Array {
          static get [Symbol.species]() {
            copies++;

            return Array;
          }
        }

        const discoverFiles = () => Files.from(${JSON.stringify(files)});

        await poku('.', { noExit: true, debug: true, plugins: [{ discoverFiles }] });

        console.log('copies:', copies);`
      );

      const { output } = await project.runDirectly('run');

      assert.strictEqual(output.match(/✔ total/g)?.length, 1, 'One file ran');
      assert.match(output, new RegExp(`copies: ${copies}\\n`));
    });

  await it('is not a test while it is being written', async () => {
    const stopped = await createSnapshotProject('discovery-stopped');

    await stopped.writeTest(
      'users',
      `import fs from 'node:fs';

      fs.renameSync = () => {};
      assert.snapshot(1, 'total');`
    );
    await stopped.run();

    const leftBehind = await readdir(`${stopped.directory}/__snapshots__`);
    const outputs = [
      await stopped.run(),
      await stopped.run('--filter=users'),
      await stopped.run('--filter=.snap'),
    ].map(({ output }) => output.match(/(PASS|FAIL) › \d/g));

    await stopped.remove();

    assert.strictEqual(leftBehind.length, 1, 'The file needs to be there');
    assert.deepStrictEqual(outputs, [
      ['PASS › 1', 'FAIL › 0'],
      ['PASS › 1', 'FAIL › 0'],
      null,
    ]);
  });

  await it('is not listed among the test files', async () => {
    const { stdout } = await inspectPoku(
      `--listFiles --filter=users ${directory}`,
      { env: createEnv() }
    );

    assert.match(stdout, new RegExp(`users\\.test\\.${ext}\\n`));
    assert.doesNotMatch(stdout, /\.snap/);
  });

  await it('is still found by listFiles() with a filter that asks for it', async () => {
    const files = await listFiles(directory, { filter: /\.snap$/ });

    assert.deepStrictEqual(
      files.map((file) => file.replace(/\\/g, '/')),
      [snapshotFile]
    );
  });

  if (!isBuild && !isWindows && GLOBAL.runtime !== 'deno')
    await it('does not start a run when it changes in watch mode', async () => {
      const watcher = watchCLI('--watchInterval=60000', {
        cwd: directory,
        env: createEnv(),
      });
      const countRuns = () =>
        watcher.getOutput().stdout.match(/✔ total/g)?.length ?? 0;
      const saveUnchanged = async (path: string) =>
        writeFile(path, await readFile(path, 'utf8'));

      try {
        await waitForExpectedResult(
          () => watcher.getOutput().stdout.includes('Watching:'),
          true,
          { timeout: 10000 }
        );
        await sleep(250);
        await saveUnchanged(snapshotFile);
        await sleep(500);
        await waitForExpectedResult(
          async () => {
            await saveUnchanged(testFile);

            return countRuns();
          },
          2,
          { interval: 250, timeout: 10000 }
        );
      } finally {
        await watcher.kill();
      }

      assert.strictEqual(
        countRuns(),
        2,
        'The interval needs to be free for the test file'
      );
    });
});

await project.remove();

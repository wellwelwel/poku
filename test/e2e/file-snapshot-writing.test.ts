import { readdir } from 'node:fs/promises';
import { ext } from '../__utils__/capture-cli.test.js';
import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('file-writing');

for (const isolation of ['process', 'none']) {
  const runBody = async (body: string, options = '') => {
    await project.remove();
    await project.writeTest('page', body);
    await project.write('pages/stored.html', 'old');

    return project.run(`--isolation=${isolation} ${options}`);
  };

  await describe(`Writing each file with ${isolation} isolation`, async () => {
    await it('happens when the test file ends, whatever ends it', async () => {
      await runBody(
        `it(() => assert.fileSnapshot('first', './pages/first.html'));
        it(() => assert.ok(false, 'another assertion'));
        process.exit(0);`
      );

      assert.strictEqual(await project.read('pages/first.html'), 'first');
    });

    await it('waits for the end of the test file', async () => {
      const { output } = await runBody(
        `import { existsSync } from 'node:fs';

        assert.fileSnapshot('first', './pages/first.html');
        console.log('written', existsSync('${project.directory}/pages/first.html'));`
      );

      assert.match(output, /written false/);
      assert.strictEqual(await project.read('pages/first.html'), 'first');
    });

    await it('ignores what the test did to node:fs after the first snapshot', async () => {
      const { exitCode } = await runBody(
        `import fs from 'node:fs';

        const { closeSync, openSync, readSync } = fs;

        assert.fileSnapshot('first', './pages/first.html');

        fs.closeSync = fs.openSync = fs.readSync = () => 'mocked';
        assert.fileSnapshot('old', './pages/stored.html');
        Object.assign(fs, { closeSync, openSync, readSync });

        fs.mkdirSync = fs.renameSync = fs.writeFileSync = () => 'mocked';
        assert.fileSnapshot('second', './others/second.html');`
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(await project.read('pages/first.html'), 'first');
      assert.strictEqual(await project.read('others/second.html'), 'second');
    });

    await it('fails the test file when one is not possible, and leaves the others written', async () => {
      const { exitCode, output } = await runBody(
        `import fs from 'node:fs';

        const { renameSync } = fs;

        fs.renameSync = (from, to) => {
          if (to.endsWith('stored.html')) throw new Error('the file is busy');

          renameSync(from, to);
        };

        assert.fileSnapshot('new', './pages/stored.html');
        assert.fileSnapshot('other', './pages/other.html');`,
        '--updateSnapshot'
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        new RegExp(
          `✘ Snapshots not written to ${project.patternOf('pages/stored.html')}: the file is busy`
        )
      );
      assert.strictEqual(await project.read('pages/stored.html'), 'old');
      assert.deepStrictEqual(
        (await readdir(`${project.directory}/pages`)).sort(),
        ['other.html', 'stored.html'],
        'Nothing is left behind'
      );
    });

    await it('leaves nothing behind when it stops in the middle', async () => {
      const { exitCode, output } = await runBody(
        `import fs from 'node:fs';

        const { writeFileSync } = fs;

        fs.writeFileSync = (path, text, options) => {
          writeFileSync(path, text.slice(0, 1), options);

          throw new Error('the disk is full');
        };

        assert.fileSnapshot('first', './pages/first.html');`
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ Snapshots not written to .+: the disk is full/);
      assert.deepStrictEqual(await readdir(`${project.directory}/pages`), [
        'stored.html',
      ]);
    });

    await it('goes to the folder of the test file that is running', async () => {
      await project.remove();
      await project.writeTest(
        'page',
        `assert.fileSnapshot('before', './pages/before.html');
        await poku('${project.directory}/inner/inner.test.${ext}', {
          noExit: true,
          isolation: 'none',
        });
        assert.fileSnapshot('after', './pages/after.html');`
      );
      await project.write(
        `inner/inner.test.${ext}`,
        `import { assert } from '../../../../../src/modules/index.js';

        assert.fileSnapshot('inner', './pages/inner.html');`
      );
      await project.run(`--isolation=${isolation} --exclude=inner.test.${ext}`);

      assert.strictEqual(await project.read('pages/before.html'), 'before');
      assert.strictEqual(await project.read('pages/after.html'), 'after');
      assert.strictEqual(await project.read('inner/pages/inner.html'), 'inner');
    });
  });
}

await it('The files taken by an exit listener are written at once, each one once', async () => {
  await project.remove();
  await project.writeTest(
    'page',
    `process.on('exit', () => {
      assert.fileSnapshot('first', './pages/first.html');
      assert.fileSnapshot('last', './pages/last.html');
      assert.fileSnapshot('first', './pages/first.html');
    });`
  );

  const { exitCode, output } = await project.run();

  assert.strictEqual(exitCode, 0, 'Exit code');
  assert.deepStrictEqual(
    output.match(/Snapshots: .+(?= ›)/g),
    ['Snapshots: 1 written', 'Snapshots: 1 written'],
    'What the run says that it wrote'
  );
  assert.strictEqual(await project.read('pages/first.html'), 'first');
  assert.strictEqual(await project.read('pages/last.html'), 'last');
});

await project.remove();

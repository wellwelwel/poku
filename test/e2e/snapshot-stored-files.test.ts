import { chmod, mkdir, readlink, stat, symlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import process from 'node:process';
import { ext } from '../__utils__/capture-cli.test.js';
import {
  contentOf,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';
import { isWindows } from '../../src/parsers/os.js';

if (isWindows) skip('Skipping for Windows');

const project = await createSnapshotProject('stored-files');
const isRoot = process.getuid?.() === 0;

for (const { assertion, call, path, stored, updated } of [
  {
    assertion: 'assert.snapshot',
    call: `assert.snapshot(2, 'total');`,
    path: `__snapshots__/page.test.${ext}.snap`,
    stored: contentOf({ total: '1' }),
    updated: contentOf({ total: '2' }),
  },
  {
    assertion: 'assert.fileSnapshot',
    call: `assert.fileSnapshot('new', './pages/home.html');`,
    path: 'pages/home.html',
    stored: 'old',
    updated: 'new',
  },
]) {
  const file = `${project.directory}/${path}`;

  const createProject = async () => {
    await project.remove();
    await project.writeTest('page', call);
  };

  await describe(`An update with ${assertion}`, async () => {
    await it('keeps a link, and changes the file that it points to', async () => {
      await createProject();
      await project.write('linked.txt', stored);
      await mkdir(dirname(file));
      await symlink('../linked.txt', file);

      const { exitCode } = await project.run('--updateSnapshot');

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(
        await readlink(file),
        '../linked.txt',
        'It is still the same link'
      );
      assert.strictEqual(await project.read('linked.txt'), updated);
    });

    await it('keeps who can read and execute the file', async () => {
      await createProject();
      await project.write(path, stored);
      await chmod(file, 0o700);

      const { exitCode } = await project.run('--updateSnapshot');
      const { mode } = await stat(file);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(await project.read(path), updated);
      assert.strictEqual((mode & 0o777).toString(8), '700');
    });

    if (!isRoot)
      await it('needs only the file open to writing, and not its folder', async () => {
        await createProject();
        await project.write(path, stored);
        await chmod(dirname(file), 0o555);

        const { exitCode } = await project.run('--updateSnapshot');

        await chmod(dirname(file), 0o755);

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.strictEqual(await project.read(path), updated);
      });
  });
}

await it('The name of a stored file can be as long as the system accepts', async () => {
  const page = `${'a'.repeat(250)}.html`;
  const testFile = 'a'.repeat(250 - `.test.${ext}`.length);

  await project.remove();
  await project.writeTest(
    testFile,
    `assert.fileSnapshot('text', './${page}');
    assert.snapshot(1, 'total');`
  );

  const { exitCode } = await project.run();

  assert.strictEqual(exitCode, 0, 'Exit code');
  assert.strictEqual(await project.read(page), 'text');
  assert.strictEqual(
    await project.readSnapshot(testFile),
    contentOf({ total: '1' })
  );
});

await project.remove();

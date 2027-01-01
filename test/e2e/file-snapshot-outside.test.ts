import { readdir, symlink } from 'node:fs/promises';
import { normalize, resolve } from 'node:path';
import { ext, inspectPoku, stripAnsi } from '../__utils__/capture-cli.test.js';
import {
  createEnv,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { escapeRegExp } from '../../src/parsers/escape-regexp.js';
import { isWindows } from '../../src/parsers/os.js';

const project = await createSnapshotProject('file-outside');
const workingFolder = `${project.directory}/inner`;
const inside = escapeRegExp(resolve(workingFolder));

const take = async (path: string, options: string) => {
  await project.remove();
  await project.write('stored.html', 'old');
  await project.write(
    `inner/test/page.test.${ext}`,
    `import { assert } from '../../../../../../src/modules/index.js';

    assert.fileSnapshot('new', ${JSON.stringify(path)});`
  );
  await symlink(
    resolve(workingFolder),
    `${project.directory}/link`,
    'junction'
  );

  const { exitCode, stdout, stderr } = await inspectPoku(
    `--debug --denoAllow=all ${options}`,
    { cwd: workingFolder, env: createEnv() }
  );

  return { exitCode, output: stripAnsi(stdout + stderr) };
};

for (const isolation of ['process', 'none']) {
  await describe(`The folder where Poku runs, with ${isolation} isolation`, async () => {
    for (const [situation, path, target] of [
      ['a relative path', '../../stored.html', 'stored.html'],
      ['an absolute path', resolve(project.directory, 'new.html'), 'new.html'],
      [
        'a folder whose name starts in the same way',
        '../../inner-pages/home.html',
        'inner-pages/home.html',
      ],
      ...(isWindows ? [['another drive', 'Z:/home.html', 'Z:/home.html']] : []),
    ])
      for (const [moment, options] of [
        ['comparing', ''],
        ['updating', '--updateSnapshot'],
      ])
        await it(`never lets ${situation} out when ${moment}`, async () => {
          const outside = escapeRegExp(resolve(project.directory, target));
          const { exitCode, output } = await take(
            path,
            `--isolation=${isolation} ${options}`
          );

          assert.strictEqual(exitCode, 1, 'Exit code');
          assert.match(
            output,
            new RegExp(
              `✘ ${outside} is outside ${inside}, the folder where Poku runs\\. Give the file a path inside it, or run Poku from the root of the project\n`
            )
          );
          assert.strictEqual(await project.read('stored.html'), 'old');
          assert.deepStrictEqual(
            (await readdir(project.directory)).sort(),
            ['inner', 'link', 'stored.html'],
            'Nothing is created outside'
          );
        });

    for (const [situation, path, target] of [
      ['a path that goes up', '../public/home.html', 'public/home.html'],
      ['a name that starts with dots', '../..notes/a.html', '..notes/a.html'],
      [
        'an absolute path',
        resolve(workingFolder, 'public/home.html'),
        'public/home.html',
      ],
      [
        'an absolute path through a link to that folder',
        resolve(project.directory, 'link/..notes/a.html'),
        '..notes/a.html',
      ],
    ])
      await it(`accepts ${situation} that stays inside`, async () => {
        const { exitCode, output } = await take(
          path,
          `--isolation=${isolation}`
        );

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.match(
          output,
          new RegExp(`✔ ${escapeRegExp(normalize(target))}\n`)
        );
        assert.strictEqual(await project.read(`inner/${target}`), 'new');
      });

    await it('is named when it is the path itself', async () => {
      const { exitCode, output } = await take('..', `--isolation=${isolation}`);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ \. cannot be read: .+\n/);
    });
  });
}

await project.remove();

import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ext } from '../__utils__/capture-cli.test.js';
import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('file');
const page = 'pages/home.html';
const location = project.patternOf(page);
const stored = '<main>\n  <h1 class="title">Stored</h1>\n</main>\n';
const actual = '<main>\n  <h1 class="title">Actual</h1>\n</main>\n';
const take = (text: string, path = `./${page}`) =>
  `assert.fileSnapshot(${JSON.stringify(text)}, ${JSON.stringify(path)});`;

const runWith = async (
  body: string,
  files: Record<string, string> = {},
  options = '',
  env: Record<string, string> = {}
) => {
  await project.remove();
  await project.writeTest('page', body);

  for (const [path, content] of Object.entries(files))
    await project.write(path, content);

  return project.run(options, env);
};

await describe('A snapshot in a file of its own', async () => {
  const situations: {
    name: string;
    stored: string | undefined;
    options: string;
    env: Record<string, string>;
    exitCode: number;
    content: string | undefined;
    notice: string | undefined;
  }[] = [
    {
      name: 'is written locally, in a folder that does not exist',
      stored: undefined,
      options: '',
      env: {},
      exitCode: 0,
      content: actual,
      notice: '1 written',
    },
    {
      name: 'is not written in CI',
      stored: undefined,
      options: '',
      env: { CI: 'true' },
      exitCode: 1,
      content: undefined,
      notice: undefined,
    },
    {
      name: 'is written in CI with the flag',
      stored: undefined,
      options: '--updateSnapshot',
      env: { CI: 'true' },
      exitCode: 0,
      content: actual,
      notice: '1 written',
    },
    {
      name: 'passes when the text is the same',
      stored: actual,
      options: '',
      env: { CI: 'true' },
      exitCode: 0,
      content: actual,
      notice: undefined,
    },
    {
      name: 'fails when the text is different',
      stored,
      options: '',
      env: {},
      exitCode: 1,
      content: stored,
      notice: undefined,
    },
    {
      name: 'is replaced with the flag',
      stored,
      options: '-u',
      env: {},
      exitCode: 0,
      content: actual,
      notice: '1 updated',
    },
    {
      name: 'is left alone by the flag when only its line breaks are different',
      stored: actual.replaceAll('\n', '\r\n'),
      options: '--updateSnapshot',
      env: {},
      exitCode: 0,
      content: actual.replaceAll('\n', '\r\n'),
      notice: undefined,
    },
  ];

  for (const isolation of ['process', 'none'])
    for (const situation of situations)
      await it(`${situation.name}, with ${isolation} isolation`, async () => {
        const { exitCode, output } = await runWith(
          take(actual),
          situation.stored === undefined ? {} : { [page]: situation.stored },
          `--isolation=${isolation} ${situation.options}`,
          situation.env
        );

        assert.strictEqual(exitCode, situation.exitCode, 'Exit code');
        assert.strictEqual(await project.read(page), situation.content);
        assert.deepStrictEqual(
          output.match(new RegExp(`(?<=Snapshots: ).+(?= › ${location})`))?.[0],
          situation.notice,
          'What the run says that it wrote'
        );
      });

  await it('prints where it is when it passes', async () => {
    const { output } = await runWith(take(actual), { [page]: actual });

    assert.match(output, new RegExp(`✔ ${location}\n`));
  });

  await it('shows both texts line by line, where it is, and how to accept the change', async () => {
    const { output } = await runWith(take(actual), { [page]: stored });

    assert.match(output, new RegExp(`✘ Different from ${location}\n`));
    assert.match(output, new RegExp(`File .*page\\.test\\.${ext}:\\d+`));
    assert.match(
      output,
      /Actual:\n +"<main>\n +<h1 class="title">Actual<\/h1>\n +<\/main>\n +"\n/
    );
    assert.match(
      output,
      /Expected \(.*--updateSnapshot\):\n +"<main>\n +<h1 class="title">Stored<\/h1>\n/
    );
  });

  await it('says in CI which file is missing and why it was not written', async () => {
    const { output } = await runWith(take(actual), {}, '', { CI: 'true' });

    assert.match(
      output,
      new RegExp(`✘ There is no ${location}, and CI does not write snapshots\n`)
    );
    assert.match(output, /Actual:\n +"<main>\n/);
    assert.match(output, /Expected \(.+\):\n +nothing stored\n/);
  });
});

await describe('The text of a file', async () => {
  await it('is stored exactly as it is, and passes again', async () => {
    const texts = {
      'empty.txt': '',
      'code.js': 'const digits = /\\d+/;\nconst greet = `Hi, ${name}`;',
      'crlf.csv': 'id,name\r\n1,Alice\r\n',
      'unicode.txt': '\uFEFFOlá, 世界 🐷',
    };
    const body = Object.entries(texts)
      .map(([name, text]) => take(text, `./texts/${name}`))
      .join('\n');

    await runWith(body);

    const { exitCode } = await project.run('', { CI: 'true' });

    assert.strictEqual(exitCode, 0, 'Exit code');

    for (const [name, text] of Object.entries(texts))
      assert.strictEqual(await project.read(`texts/${name}`), text, name);
  });

  await it('passes again when UTF-8 cannot hold a part of it', async () => {
    await runWith(`assert.fileSnapshot('a\\uD83D', './${page}');`);

    const { exitCode } = await project.run('', { CI: 'true' });

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(await project.read(page), 'a\uFFFD');
  });

  await it('shows the line breaks that the stored one does not have', async () => {
    const { exitCode, output } = await runWith(take('a\r\nb'), {
      [page]: 'a\nb',
    });

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(output, /Actual:\n +"a\\r\n +b"\n/);
  });

  await it('has to be a text', async () => {
    const values = {
      'an object': '{ id: 1 }',
      'an array': '[1]',
      'a number': '1',
      'a boolean': 'true',
      undefined: 'undefined',
      null: 'null',
    };
    const { exitCode, output } = await runWith(
      Object.values(values)
        .map((value) => `it(() => assert.fileSnapshot(${value}, './${page}'));`)
        .join('\n')
    );

    assert.strictEqual(exitCode, 1, 'Exit code');

    for (const name of Object.keys(values))
      assert.match(
        output,
        new RegExp(
          `✘ assert\\.fileSnapshot needs a text, and received ${name}\\. Convert it first, as in JSON\\.stringify\\(value, null, 2\\)\n`
        )
      );

    assert.strictEqual(await project.read(page), undefined);
  });
});

await describe('The path of a file', async () => {
  for (const isolation of ['process', 'none'])
    await it(`starts at the test file, wherever the call or the process is, with ${isolation} isolation`, async () => {
      await runWith(
        `const { takeInside } = await import('./helpers/take.${ext}');

        process.chdir('${project.directory}/helpers');
        takeInside(assert);
        ${take('strict', './strict.html').replace('assert', 'strict')}`,
        {
          [`helpers/take.${ext}`]: `export const takeInside = (assert) => ${take(actual)}\n`,
        },
        `--isolation=${isolation}`
      );

      const { exitCode } = await project.run(`--isolation=${isolation}`, {
        CI: 'true',
      });

      assert.strictEqual(exitCode, 0, 'The next run needs to find the files');
      assert.strictEqual(await project.read(page), actual);
      assert.strictEqual(await project.read('strict.html'), 'strict');
      assert.deepStrictEqual(await readdir(`${project.directory}/helpers`), [
        `take.${ext}`,
      ]);
    });

  await it('can be absolute, or outside the folder of the test file', async () => {
    const absolute = resolve(project.directory, 'absolute.html');

    await runWith('', {
      [`inner/outside.test.${ext}`]: `import { assert } from '../../../../../src/modules/index.js';

      ${take('outside', '../outside.html')}
      ${take('absolute', absolute)}`,
    });

    assert.strictEqual(await project.read('outside.html'), 'outside');
    assert.strictEqual(await project.read('absolute.html'), 'absolute');
  });

  await it('starts at the script of a worker that takes the snapshot', async () => {
    await runWith(
      `import { Worker } from 'node:worker_threads';

      await new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./workers/take.${ext}', import.meta.url));

        worker.on('error', reject);
        worker.on('exit', resolve);
      });`,
      {
        [`workers/take.${ext}`]: `import { assert } from '../../../../../src/modules/index.js';

        ${take(actual)}`,
      }
    );

    assert.strictEqual(await project.read(`workers/${page}`), actual);
  });

  for (const path of ['undefined', '42', "''", "'  '", "'./pages/'"])
    await it(`is refused when it is ${path}, with an example to follow`, async () => {
      const { exitCode, output } = await runWith(
        `assert.fileSnapshot('text', ${path});`
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        /✘ assert\.fileSnapshot needs the path of a file, as in assert\.fileSnapshot\(html, "\.\/pages\/home\.html"\)\n/
      );
      assert.strictEqual(await project.read('pages'), undefined);
    });

  await it('is refused when Poku would take the file for something else', async () => {
    const testFile = project.patternOf('output.test.js');
    const specFile = project.patternOf('home.spec.html');
    const snapshotFile = project.patternOf('home.snap');
    const { exitCode, output } = await runWith(
      ['output.test.js', 'home.spec.html', 'home.snap']
        .map((path) => `it(() => ${take('text', path).slice(0, -1)});`)
        .join('\n'),
      { 'home.spec.html': 'text' },
      '--updateSnapshot --exclude=home.spec.html'
    );

    assert.strictEqual(exitCode, 1, 'Exit code');

    for (const path of [testFile, specFile])
      assert.match(
        output,
        new RegExp(
          `✘ ${path} would run as a test\\. Take "\\.test\\." or "\\.spec\\." out of its path\n`
        )
      );

    assert.match(
      output,
      new RegExp(
        `✘ ${snapshotFile} has the extension that assert\\.snapshot uses\\. Give the file the extension of its content\n`
      )
    );
    assert.strictEqual(await project.read('output.test.js'), undefined);
    assert.strictEqual(await project.read('home.snap'), undefined);
  });

  await it('is never written over a folder', async () => {
    const { exitCode, output } = await runWith(
      take('text', './pages'),
      { [page]: stored },
      '--updateSnapshot'
    );

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      new RegExp(`✘ ${project.patternOf('pages')} cannot be read: .+\n`)
    );
    assert.strictEqual(await project.read(page), stored);
  });
});

await project.remove();

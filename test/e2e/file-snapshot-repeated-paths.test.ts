import {
  contentOf,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('repeated-paths');
const page = 'pages/home.html';
const reused = new RegExp(
  `✘ ${project.patternOf(page)} was already used in this run for another text\n`
);
const different = new RegExp(`✘ Different from ${project.patternOf(page)}\n`);

for (const isolation of ['process', 'none']) {
  const runBody = async (
    body: string,
    stored?: string,
    options = '',
    env: Record<string, string> = {}
  ) => {
    await project.remove();
    await project.writeTest('paths', body);

    if (stored !== undefined) await project.write(page, stored);

    const { exitCode, output } = await project.run(
      `--isolation=${isolation} ${options}`,
      env
    );

    return { exitCode, output, content: await project.read(page) };
  };

  await describe(`A repeated path with ${isolation} isolation`, async () => {
    for (const [situation, stored] of [
      ['before its file exists', undefined],
      ['when its file has the text', 'first'],
    ] as const) {
      await it(`passes with the same text ${situation}, however it is written`, async () => {
        const { exitCode, output, content } = await runBody(
          `it(() => assert.fileSnapshot('first', './pages/home.html'));
          it(() => assert.fileSnapshot('first', 'pages/../pages/home.html'));`,
          stored
        );

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.strictEqual(output.match(/✔ /g)?.length, 2, 'Both pass');
        assert.strictEqual(content, 'first');
      });

      await it(`fails with another text ${situation}, and shows the first one`, async () => {
        const { exitCode, output, content } = await runBody(
          `it(() => assert.fileSnapshot('first', './pages/home.html'));
          process.chdir('test');
          it(() => assert.fileSnapshot('second', './pages/home.html'));`,
          stored,
          '--updateSnapshot'
        );

        assert.strictEqual(exitCode, 1, 'Exit code');
        assert.match(output, reused);
        assert.strictEqual(
          output.match(/(?<=Snapshots: ).+(?= ›)/)?.[0],
          stored === undefined ? '1 written' : undefined,
          'Only a new file is written'
        );
        assert.doesNotMatch(output, /Snapshots not written/);
        assert.match(
          output,
          /Actual:\s+"second"\s+Expected \(the first text, .+\):\s+"first"\n/
        );
        assert.strictEqual(content, 'first');
      });
    }

    await it('fails with another text when its file has the first one, and shows what is stored', async () => {
      const { exitCode, output, content } = await runBody(
        `it(() => assert.fileSnapshot('first', './pages/home.html'));
        it(() => assert.fileSnapshot('second', './pages/home.html'));`,
        'first'
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, different);
      assert.match(
        output,
        /Actual:\s+"second"\s+Expected \(.+--updateSnapshot\):\s+"first"\n/
      );
      assert.strictEqual(content, 'first');
    });

    await it('fails with the text that the flag is replacing', async () => {
      const { exitCode, output, content } = await runBody(
        `it(() => assert.fileSnapshot('new', './pages/home.html'));
        it(() => assert.fileSnapshot('old', './pages/home.html'));`,
        'old',
        '--updateSnapshot'
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, reused);
      assert.strictEqual(content, 'new');
    });
  });

  await describe(`A path whose file the test changes, with ${isolation} isolation`, async () => {
    const takeAgain = (text: string) =>
      `assert.fileSnapshot('first', './pages/home.html');
      writeFileSync('${project.directory}/${page}', 'changed');
      assert.fileSnapshot('${text}', './pages/home.html');`;

    for (const [place, runInside] of [
      ['', (body: string) => body],
      [
        ' in a capture',
        (body: string) =>
          `const captured = await captureAssertions(() => {
            ${body}
          });

          captured.report();`,
      ],
    ] as const) {
      const runChanged = (text: string, options?: string) =>
        runBody(
          `import { writeFileSync } from 'node:fs';

          ${runInside(takeAgain(text))}`,
          'first',
          options
        );

      await it(`is compared with what its file has by then${place}`, async () => {
        const same = await runChanged('changed');
        const another = await runChanged('first');

        assert.strictEqual(same.exitCode, 0, 'Exit code with the same text');
        assert.strictEqual(another.exitCode, 1, 'Exit code with another text');
        assert.match(another.output, different);
        assert.match(
          another.output,
          /Actual:\s+"first"\s+Expected \(.+--updateSnapshot\):\s+"changed"\n/
        );
        assert.strictEqual(another.content, 'changed');
      });

      await it(`is compared with the first text, and keeps it, when the flag is on${place}`, async () => {
        const same = await runChanged('first', '--updateSnapshot');
        const another = await runChanged('changed', '--updateSnapshot');

        assert.strictEqual(same.exitCode, 0, 'Exit code with the same text');
        assert.match(same.output, /Snapshots: 1 updated › /);
        assert.strictEqual(same.content, 'first');
        assert.strictEqual(another.exitCode, 1, 'Exit code with another text');
        assert.match(another.output, reused);
        assert.match(
          another.output,
          /Actual:\s+"changed"\s+Expected \(the first text, .+\):\s+"first"\n/
        );
        assert.strictEqual(another.content, 'first');
      });
    }
  });

  await describe(`A path whose file the test removes, with ${isolation} isolation`, async () => {
    const takeAgain = (text: string) =>
      `import { rmSync } from 'node:fs';

      assert.fileSnapshot('first', './pages/home.html');
      rmSync('${project.directory}/${page}');
      assert.fileSnapshot('${text}', './pages/home.html');`;

    for (const [situation, text] of [
      ['the same text', 'first'],
      ['another text', 'second'],
    ])
      await it(`is written again with ${situation}`, async () => {
        const { exitCode, content } = await runBody(takeAgain(text), 'first');

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.strictEqual(content, text);
      });

    await it('is missing in CI', async () => {
      const { exitCode, output, content } = await runBody(
        takeAgain('first'),
        'first',
        '',
        { CI: 'true' }
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        new RegExp(`✘ There is no ${project.patternOf(page)}, and CI does not`)
      );
      assert.strictEqual(content, undefined);
    });

    await it('fails with another text when the flag is on', async () => {
      const { exitCode, output, content } = await runBody(
        takeAgain('second'),
        'first',
        '--updateSnapshot'
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, reused);
      assert.strictEqual(content, 'first');
    });

    await it('is written again when a capture that had found it is reported later', async () => {
      const { exitCode, content } = await runBody(
        `import { rmSync } from 'node:fs';

        const captured = await captureAssertions(() =>
          assert.fileSnapshot('first', './pages/home.html')
        );

        rmSync('${project.directory}/${page}');
        assert.fileSnapshot('first', './pages/home.html');
        captured.report();`,
        'first'
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'first');
    });

    await it('is written again by a capture', async () => {
      const { exitCode, content } = await runBody(
        `import { rmSync } from 'node:fs';

        const captured = await captureAssertions(() => {
          assert.fileSnapshot('first', './pages/home.html');
          rmSync('${project.directory}/${page}');
          assert.fileSnapshot('second', './pages/home.html');
        });

        captured.report();`,
        'first'
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'second');
    });
  });

  await describe(`A new attempt with ${isolation} isolation`, async () => {
    await it('replaces what the previous one took, in both kinds of snapshot', async () => {
      const { exitCode, content } = await runBody(
        `let attempt = 0;

        await retry(3, () => {
          attempt++;
          assert.snapshot(attempt, 'attempt');
          assert.fileSnapshot(\`attempt \${attempt}\`, './pages/home.html');
          assert.snapshot(attempt, 'attempt');
          assert.strictEqual(attempt, 3);
        });`
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'attempt 3');
      assert.strictEqual(
        await project.readSnapshot('paths'),
        contentOf({ attempt: '3' })
      );
    });

    await it('leaves out a path that only the previous one used', async () => {
      const { exitCode, content } = await runBody(
        `let attempt = 0;

        await retry(2, () => {
          attempt++;
          if (attempt === 1) assert.fileSnapshot('first', './pages/home.html');
          assert.strictEqual(attempt, 2);
        });`
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, undefined);
    });

    await it('writes the file that is gone since the previous one', async () => {
      const { exitCode, content } = await runBody(
        `import { rmSync } from 'node:fs';

        let attempt = 0;

        await retry(2, () => {
          attempt++;

          try {
            assert.fileSnapshot(attempt === 1 ? 'new' : 'old', './pages/home.html');
          } finally {
            if (attempt === 1) rmSync('${project.directory}/${page}');
          }
        });`,
        'old'
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'old');
    });

    await it('compares again with what is stored', async () => {
      const { exitCode, content } = await runBody(
        `let attempt = 0;

        await retry(2, () => {
          attempt++;
          assert.fileSnapshot(attempt === 1 ? 'old' : 'new', './pages/home.html');
          assert.strictEqual(attempt, 2);
        });`,
        'old',
        '--updateSnapshot'
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'new');
    });
  });

  await describe(`A capture with ${isolation} isolation`, async () => {
    await it('leaves nothing behind when it is discarded', async () => {
      const { exitCode, output, content } = await runBody(
        `await captureAssertions(() =>
          assert.fileSnapshot('captured', './pages/home.html')
        );
        assert.fileSnapshot('taken', './pages/home.html');`
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(output.match(/✔ /g)?.length, 1, 'Reports');
      assert.strictEqual(content, 'taken');
    });

    await it('knows the text that waits to be written', async () => {
      const { output, content } = await runBody(
        `assert.fileSnapshot('taken', './pages/home.html');

        const captured = await captureAssertions(() =>
          assert.fileSnapshot('captured', './pages/home.html')
        );

        console.log(\`the capture \${captured.status}\`);`
      );

      assert.match(output, /the capture failed/);
      assert.strictEqual(content, 'taken');
    });

    await it('stores its text when it is reported', async () => {
      const { exitCode, content } = await runBody(
        `const captured = await captureAssertions(() =>
          assert.fileSnapshot('captured', './pages/home.html')
        );

        captured.report();`
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(content, 'captured');
    });

    for (const [situation, change] of [
      ['its file stays', ''],
      ['its file changes', `writeFileSync(path, 'changed');`],
      ['its file is removed', 'rmSync(path);'],
    ])
      await it(`fails with the text that it took when another one was taken before its report and ${situation}`, async () => {
        const { exitCode, output, content } = await runBody(
          `import { rmSync, writeFileSync } from 'node:fs';

          const path = '${project.directory}/${page}';
          const captured = await captureAssertions(() =>
            assert.fileSnapshot('old', './pages/home.html')
          );

          ${change}
          assert.fileSnapshot('new', './pages/home.html');
          captured.report();`,
          'old',
          '--updateSnapshot'
        );

        assert.strictEqual(exitCode, 1, 'Exit code');
        assert.match(output, reused);
        assert.match(
          output,
          /Actual:\s+"old"\s+Expected \(the first text, .+\):\s+"new"\n/
        );
        assert.strictEqual(content, 'new');
      });
  });
}

await project.remove();

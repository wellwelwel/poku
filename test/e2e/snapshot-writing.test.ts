import { readdir, writeFile } from 'node:fs/promises';
import { ext } from '../__utils__/capture-cli.test.js';
import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { isWindows } from '../../src/parsers/os.js';

const header =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot\n';
const project = await createSnapshotProject('writing');

const contentOf = (entries: Record<string, string>) =>
  Object.entries(entries).reduce(
    (content, [name, value]) =>
      `${content}\nexports[\`${name}\`] = \`${value}\`;\n`,
    header
  );

for (const isolation of ['process', 'none']) {
  const options = `--isolation=${isolation}`;

  await describe(`Writing with ${isolation} isolation`, async () => {
    await it('says how many snapshots the file wrote and updated', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `assert.snapshot(1, 'kept');
        assert.snapshot(2, 'changed');
        assert.snapshot(3, 'first new');
        assert.snapshot(4, 'second new');`
      );
      await project.writeSnapshot(
        'users',
        contentOf({ changed: '1', kept: '1' })
      );

      const { output } = await project.run(`${options} --updateSnapshot`);

      assert.match(output, /Snapshots: 2 written, 1 updated › /);
      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({
          changed: '2',
          'first new': '3',
          kept: '1',
          'second new': '4',
        })
      );
    });

    await it('leaves the file and the output alone when nothing changed', async () => {
      const content = contentOf({ total: '1' }).replace('Poku', 'Jest');

      await project.remove();
      await project.writeTest('users', `assert.snapshot(1, 'total');`);
      await project.writeSnapshot('users', content);

      const { output } = await project.run(`${options} --updateSnapshot`);

      assert.doesNotMatch(output, /Snapshots/);
      assert.strictEqual(await project.readSnapshot('users'), content);
    });

    await it('gives each file its own snapshots', async () => {
      await project.remove();

      for (const name of ['first', 'second'])
        await project.writeTest(name, `assert.snapshot('${name}', 'name');`);

      await project.run(options);

      const { exitCode } = await project.run(options, { CI: 'true' });

      assert.strictEqual(exitCode, 0, 'The same names need to pass again');
      assert.strictEqual(
        await project.readSnapshot('first'),
        contentOf({ name: '"first"' })
      );
      assert.strictEqual(
        await project.readSnapshot('second'),
        contentOf({ name: '"second"' })
      );
    });

    await it('happens when the file calls process.exit()', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `assert.snapshot(1, 'total');
        process.exit(0);`
      );
      await project.run(options);

      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({ total: '1' })
      );
    });

    await it('happens when another test of the file fails', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `await it(() => assert.snapshot(1, 'total'));
        await it(() => assert.ok(false));`
      );

      const { exitCode } = await project.run(options);

      assert.strictEqual(exitCode, 1, 'The file needs to fail');
      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({ total: '1' })
      );
    });

    await it('ignores what the test did to node:fs after the first snapshot', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `import fs from 'node:fs';

        assert.snapshot(1, 'before');
        fs.readFileSync = () => 'mocked';
        fs.writeFileSync = () => {};
        fs.renameSync = () => {};
        assert.snapshot(2, 'after');`
      );

      const { exitCode, output } = await project.run(options);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.match(output, /Snapshots: 2 written/);
      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({ after: '2', before: '1' })
      );
    });

    await it('never overwrites a file that was damaged in the meantime', async () => {
      const damaged = `${contentOf({ total: '1' })}\nexports[\`cut`;

      await project.remove();
      await project.writeTest(
        'users',
        `import { writeFileSync } from 'node:fs';

        assert.snapshot(1, 'new');
        writeFileSync(
          '${project.directory}/__snapshots__/users.test.${ext}.snap',
          ${JSON.stringify(damaged)}
        );`
      );
      await project.writeSnapshot('users', contentOf({ total: '1' }));

      const { exitCode, output } = await project.run(options);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ Snapshots not written to .+: Line 5: .+ Fix it/);
      assert.strictEqual(await project.readSnapshot('users'), damaged);
    });

    await it('leaves nothing behind when the file cannot be replaced', async () => {
      const content = contentOf({ total: '1' });

      await project.remove();
      await project.writeTest(
        'users',
        `import fs from 'node:fs';

        fs.renameSync = () => {
          throw new Error('the file is busy');
        };
        assert.snapshot(2, 'new');`
      );
      await project.writeSnapshot('users', content);

      const { exitCode, output } = await project.run(options);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ Snapshots not written to .+: the file is busy/);
      assert.strictEqual(await project.readSnapshot('users'), content);
      assert.deepStrictEqual(
        await readdir(`${project.directory}/__snapshots__`),
        [`users.test.${ext}.snap`]
      );
    });

    if (!isWindows)
      await it('never cuts the file under who is reading it', async () => {
        const content = contentOf({ total: '1' });

        await project.remove();
        await project.writeTest(
          'users',
          `import { openSync, readFileSync } from 'node:fs';

          const path = '${project.directory}/__snapshots__/users.test.${ext}.snap';
          const openFile = openSync(path, 'r');

          assert.snapshot(2, 'new');
          process.on('exit', () => {
            const isWritten = readFileSync(path, 'utf8').includes('new');

            console.log('replaced', isWritten);
            console.log('read', JSON.stringify(readFileSync(openFile, 'utf8')));
          });`
        );
        await project.writeSnapshot('users', content);

        const { output } = await project.run();

        assert.match(output, /replaced true/);
        assert.strictEqual(
          output.match(/read (".*")/)?.[1],
          JSON.stringify(content)
        );
      });

    await it('includes a capture reported while the process exits', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `const captured = await captureAssertions(() => assert.snapshot(1, 'total'));

        process.on('exit', () => captured.report());
        process.exit(0);`
      );
      await project.run(options);

      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({ total: '1' })
      );
    });

    await it('fails the file when it is not possible', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `import { writeFileSync } from 'node:fs';

        assert.snapshot(1, 'total');
        writeFileSync('${project.directory}/__snapshots__', '');`
      );

      const { exitCode, output } = await project.run(options);

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
      assert.match(output, /✘ Snapshots not written to .+users.+\.snap: .+/);
      assert.match(output, /PASS › 0 +FAIL › 1/);
    });

    await it('fails a file that calls process.exit() when it is not possible', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `import { writeFileSync } from 'node:fs';

        assert.snapshot(1, 'total');
        writeFileSync('${project.directory}/__snapshots__', '');
        process.exit(0);`
      );

      const { exitCode } = await project.run(options);

      assert.strictEqual(exitCode, 1, 'The run needs to fail');
    });

    await it('keeps the entries that something else wrote in the meantime', async () => {
      await project.remove();
      await project.writeTest(
        'users',
        `import { readFileSync, writeFileSync } from 'node:fs';

        const path = '${project.directory}/__snapshots__/users.test.${ext}.snap';

        assert.snapshot(1, 'total');
        writeFileSync(path, readFileSync(path, 'utf8').replace('old', 'new'));`
      );
      await project.writeSnapshot('users', contentOf({ old: '2' }));
      await project.run(options);

      assert.strictEqual(
        await project.readSnapshot('users'),
        contentOf({ new: '2', total: '1' })
      );
    });

    await it('goes to the file of a nested run', async () => {
      await project.remove();
      await project.writeTest(
        'outer',
        `assert.snapshot('before', 'before');
        await poku('${project.directory}/inner.test.${ext}', {
          noExit: true,
          isolation: 'none',
        });
        assert.snapshot('after', 'after');`
      );
      await project.writeTest('inner', `assert.snapshot('inner', 'inner');`);
      await project.run(`${options} --filter=outer`);

      assert.strictEqual(
        await project.readSnapshot('outer'),
        contentOf({ after: '"after"', before: '"before"' })
      );
      assert.strictEqual(
        await project.readSnapshot('inner'),
        contentOf({ inner: '"inner"' })
      );
    });

    for (const { situation, body, filter } of [
      {
        situation: 'only some names run',
        body: '',
        filter: '--testNamePattern=total',
      },
      {
        situation: 'some names are skipped',
        body: '',
        filter: '--testSkipPattern=other',
      },
      {
        situation: 'only some tests are marked to run',
        body: `await it.only('marked', () => {});`,
        filter: '--only',
      },
      {
        situation: 'an assertion fails',
        body: 'await it(() => assert.ok(false));',
        filter: '',
      },
      {
        situation: 'the file throws',
        body: `throw new Error('stopped');`,
        filter: '',
      },
    ])
      await it(`says nothing about unused entries when ${situation}`, async () => {
        await project.remove();
        await project.writeTest(
          'users',
          `assert.snapshot(1, 'total');
          ${body}`
        );
        await project.writeSnapshot(
          'users',
          contentOf({ old: '1', total: '1' })
        );

        const { output } = await project.run(
          `${options} ${filter} --updateSnapshot`
        );

        assert.match(output, /✔ total/);
        assert.doesNotMatch(output, /Snapshots not used/);
      });

    await it('lists the entries that nobody used with the flag, and keeps them', async () => {
      const content = contentOf({ old: '1', total: '1' });

      await project.remove();
      await project.writeTest('users', `assert.snapshot(1, 'total');`);
      await project.writeSnapshot('users', content);

      const updating = await project.run(`${options} --updateSnapshot`);
      const comparing = await project.run(options);

      assert.match(
        updating.output,
        /Snapshots not used in this run, kept › .+\n +old\n/
      );
      assert.doesNotMatch(comparing.output, /Snapshots not used/);
      assert.strictEqual(await project.readSnapshot('users'), content);
    });
  });
}

await describe('Writing at the end of the process', async () => {
  await it('includes a snapshot taken by an exit listener', async () => {
    await project.remove();
    await project.writeTest(
      'users',
      `process.on('exit', () => assert.snapshot(1, 'first'));
      assert.snapshot(2, 'second');
      process.on('exit', () => assert.snapshot(3, 'third'));`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('users'),
      contentOf({ first: '1', second: '2', third: '3' })
    );
  });

  await it('fails the run when it is not possible, after a file that Poku had to wait for', async () => {
    await project.remove();
    await project.writeTest(
      'first',
      `it('slow', () => new Promise((resolve) => setTimeout(resolve, 10)));`
    );
    await project.writeTest(
      'second',
      `import { writeFileSync } from 'node:fs';

      assert.snapshot(1, 'total');
      writeFileSync('${project.directory}/__snapshots__', '');
      process.exit(0);`
    );

    const { exitCode, output } = await project.run('--isolation=none');

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(output, /✘ Snapshots not written to .+second.+\.snap: .+/);
  });

  await it('includes a capture reported after its file ended, without isolation', async () => {
    await project.remove();
    await project.writeTest(
      'first',
      `const captured = await captureAssertions(() => assert.snapshot(1, 'total'));

      assert.snapshot(2, 'other');
      setTimeout(captured.report, 50);`
    );
    await project.writeTest(
      'second',
      `await it(() => new Promise((resolve) => setTimeout(resolve, 500)));`
    );
    await project.run('--isolation=none');

    assert.strictEqual(
      await project.readSnapshot('first'),
      contentOf({ other: '2', total: '1' })
    );
  });

  await it('leaves no serializer behind for the next file without isolation', async () => {
    await project.remove();
    await project.writeTest('first', `assert.snapshot('actual', 'value');`);
    await project.writeTest(
      'second',
      `const serializers = globalThis[Symbol.for('@pokujs/poku.serializers.v1')];

      console.log('serializers left', serializers.size);`
    );
    await project.writeSnapshot('first', contentOf({ value: '"stored"' }));

    const { output } = await project.run('--isolation=none');

    assert.match(output, /✘ value › Different/);
    assert.match(output, /serializers left 0/);
  });

  await it('says nothing about unused entries when a pattern of the config file is a RegExp', async () => {
    const config = `${project.directory}/poku.config.js`;

    await project.remove();
    await project.writeTest(
      'users',
      `await it('total', () => assert.snapshot(1, 'total'));
      await it('other', () => assert.snapshot(2, 'other'));`
    );
    await project.writeSnapshot('users', contentOf({ other: '2', total: '1' }));
    await writeFile(config, 'export default { testNamePattern: /total/ };\n');

    const { output } = await project.run(
      `--isolation=none --updateSnapshot --config=${config}`
    );

    assert.match(output, /✔ total/);
    assert.doesNotMatch(output, /✔ other/);
    assert.doesNotMatch(output, /Snapshots not used/);
  });

  await it('leaves no listener behind after each file without isolation', async () => {
    const files = Array.from({ length: 12 }, (_, index) => `file-${index}`);

    await project.remove();

    for (const file of files)
      await project.writeTest(file, `assert.snapshot('${file}', 'name');`);

    const { exitCode, output } = await project.run('--isolation=none');

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.doesNotMatch(output, /MaxListenersExceededWarning/);
  });
});

await project.remove();

import { readdir } from 'node:fs/promises';
import { ext } from '../__utils__/capture-cli.test.js';
import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const header =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot\n';
const project = await createSnapshotProject('modes');
const location = project.patternOfSnapshot('value');
const stored = `${header}\nexports[\`value\`] = \`"stored"\`;\n`;
const actual = `${header}\nexports[\`value\`] = \`"actual"\`;\n`;

const takeValue = async (
  content: string | undefined,
  options: string,
  env: Record<string, string>
) => {
  await project.remove();
  await project.writeTest('value', `assert.snapshot('actual', 'value');`);

  if (content !== undefined) await project.writeSnapshot('value', content);

  const { exitCode, output } = await project.run(options, env);

  return { exitCode, output, content: await project.readSnapshot('value') };
};

await describe('A snapshot', async () => {
  const situations: {
    name: string;
    stored: string | undefined;
    options: string;
    env: Record<string, string>;
    exitCode: number;
    content: string | undefined;
  }[] = [
    {
      name: 'without an entry is written locally',
      stored: undefined,
      options: '',
      env: {},
      exitCode: 0,
      content: actual,
    },
    {
      name: 'without an entry fails in CI',
      stored: undefined,
      options: '',
      env: { CI: 'true' },
      exitCode: 1,
      content: undefined,
    },
    {
      name: 'without an entry is written in CI with the flag',
      stored: undefined,
      options: '--updateSnapshot',
      env: { CI: 'true' },
      exitCode: 0,
      content: actual,
    },
    {
      name: 'equal to its entry passes locally',
      stored: actual,
      options: '',
      env: {},
      exitCode: 0,
      content: actual,
    },
    {
      name: 'equal to its entry passes in CI',
      stored: actual,
      options: '',
      env: { CI: 'true' },
      exitCode: 0,
      content: actual,
    },
    {
      name: 'different from its entry fails locally',
      stored,
      options: '',
      env: {},
      exitCode: 1,
      content: stored,
    },
    {
      name: 'different from its entry fails in CI',
      stored,
      options: '',
      env: { CI: 'true' },
      exitCode: 1,
      content: stored,
    },
    {
      name: 'different from its entry is rewritten with --updateSnapshot',
      stored,
      options: '--updateSnapshot',
      env: {},
      exitCode: 0,
      content: actual,
    },
    {
      name: 'different from its entry is rewritten with -u',
      stored,
      options: '-u',
      env: { CI: 'true' },
      exitCode: 0,
      content: actual,
    },
    {
      name: 'different from its entry fails when the flag receives a value',
      stored,
      options: '--updateSnapshot=false',
      env: {},
      exitCode: 1,
      content: stored,
    },
    {
      name: 'different from its entry fails with another flag that starts with -u',
      stored,
      options: '-unknown',
      env: {},
      exitCode: 1,
      content: stored,
    },
    ...['0', 'false'].map((CI) => ({
      name: `without an entry is written when CI is ${CI}`,
      stored: undefined,
      options: '',
      env: { CI },
      exitCode: 0,
      content: actual,
    })),
  ];

  for (const situation of situations)
    await it(situation.name, async () => {
      const { exitCode, content } = await takeValue(
        situation.stored,
        situation.options,
        situation.env
      );

      assert.strictEqual(exitCode, situation.exitCode, 'Exit code');
      assert.strictEqual(content, situation.content, 'Snapshot file');
    });

  await it('prints its name when it passes', async () => {
    const { output } = await takeValue(actual, '', {});

    assert.match(output, /✔ value\n/);
  });

  await it('says which value changed, where it is stored, and how to accept it', async () => {
    const { output } = await takeValue(stored, '', {});

    assert.match(output, new RegExp(`✘ value › Different from ${location}`));
    assert.match(output, new RegExp(`File .*value\\.test\\.${ext}:\\d+`));
    assert.match(
      output,
      /Actual:\s+"actual"\s+Expected \(.*--updateSnapshot\)/
    );
    assert.match(output, /--updateSnapshot\):\s+"stored"/);
  });

  await it('says in CI which value is missing and why it was not written', async () => {
    const { output } = await takeValue(undefined, '', { CI: 'true' });

    assert.match(
      output,
      new RegExp(
        `✘ value › Missing in ${location}, and CI does not write snapshots`
      )
    );
    assert.match(output, /Actual:\s+"actual"/);
    assert.match(output, /Expected \(.+\):\s+nothing stored\n/);
  });

  await it('counts for the test and for the run like any other assertion', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `await describe('suite', async () => {
        await it('changed', () => assert.snapshot('actual', 'value'));
        await it('kept', () => assert.snapshot('kept', 'other'));
      });`
    );
    await project.writeSnapshot('value', stored);

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(output, /✔ other/, 'The next test needs to run');
    assert.match(output, /PASS › 0 +FAIL › 1/, 'The file needs to fail');
  });
});

await describe('The name of a snapshot', async () => {
  await it('is the key of its entry, exactly as given', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `await describe('suite', async () => {
        await it('test', () => {
          assert.snapshot(1, ' spaces and > signs ');
          strict.snapshot(2, 'users list');
        });
      });`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      `${header}\nexports[\` spaces and > signs \`] = \`1\`;\n\nexports[\`users list\`] = \`2\`;\n`
    );
  });

  for (const name of ['undefined', '""', '"  "', '42', '{}'])
    await it(`fails when it is ${name}, with an example to follow`, async () => {
      await project.remove();
      await project.writeTest('value', `assert.snapshot('actual', ${name});`);

      const { exitCode, output } = await project.run();

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        /✘ assert\.snapshot needs a name .+ assert\.snapshot\(value, "users list"\)/
      );
      assert.strictEqual(await project.readSnapshot('value'), undefined);
    });
});

await describe('The value of a snapshot', async () => {
  await it('is read during the call', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `const user = { step: 1 };

      assert.snapshot(user, 'user');
      user.step = 2;`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      `${header}\nexports[\`user\`] = \`\n{\n  "step": 1,\n}\n\`;\n`
    );
  });

  await it('is printed line by line when it changes', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `assert.snapshot('first\\nactual', 'lines');`
    );
    await project.writeSnapshot(
      'value',
      `${header}\nexports[\`lines\`] = \`\n"first\nstored"\n\`;\n`
    );

    const { output } = await project.run();

    assert.match(output, /Actual:\n +"first\n +actual"\n/);
    assert.match(output, /Expected \(.+\):\n +"first\n +stored"\n/);
  });

  for (const { situation, report } of [
    {
      situation: 'after a nested run',
      report: `await poku('${project.directory}/nested.test.${ext}', {
        noExit: true,
        isolation: 'none',
      });
      captured.report();`,
    },
    {
      situation: 'while the process exits',
      report: `process.on('exit', () => captured.report());`,
    },
  ])
    await it(`is printed line by line when a capture reports it ${situation}`, async () => {
      await project.remove();
      await project.writeTest('nested', `assert.snapshot(1, 'one');`);
      await project.writeTest(
        'value',
        `const captured = await captureAssertions(() =>
          assert.snapshot('first\\nactual', 'lines')
        );

        ${report}`
      );
      await project.writeSnapshot(
        'value',
        `${header}\nexports[\`lines\`] = \`\n"first\nstored"\n\`;\n`
      );

      const { output } = await project.run('--filter=value');

      assert.match(output, /Actual:\n +"first\n +actual"\n/);
      assert.match(output, /Expected \(.+\):\n +"first\n +stored"\n/);
    });

  await it('does not change how other assertions print theirs', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `await it(() => assert.snapshot('actual', 'value'));
      await it(() => assert.strictEqual('first\\nsecond', 'third'));`
    );
    await project.writeSnapshot('value', stored);

    const { output } = await project.run();

    assert.match(output, /Actual:\n +"first\\nsecond"\n/);
  });

  await it('fails with the reason when it cannot be stored', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `const user = {
        get name() {
          throw new Error('no connection');
        },
      };

      assert.snapshot(user, 'user');`
    );

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      /✘ user › The value cannot be stored in a snapshot\. Reason: .*no connection/
    );
    assert.strictEqual(await project.readSnapshot('value'), undefined);
  });

  await it('goes through the registered serializers', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `class Money { amount = 10; }

      registerSerializer({
        name: 'money',
        test: (value) => value instanceof Money,
        serialize: (value) => \`$\${value.amount}\`,
      });

      assert.snapshot(new Money(), 'price');`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      `${header}\nexports[\`price\`] = \`$10\`;\n`
    );
  });
});

await describe('The file of a snapshot', async () => {
  await it('stays beside the test file when a helper takes the snapshot', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `const { takeInside } = await import('./helpers/take.${ext}');

      takeInside(assert);`
    );
    await project.write(
      `helpers/take.${ext}`,
      `export const takeInside = (assert) => assert.snapshot(1, 'one');\n`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      `${header}\nexports[\`one\`] = \`1\`;\n`
    );
    assert.deepStrictEqual(await readdir(`${project.directory}/helpers`), [
      `take.${ext}`,
    ]);
  });

  for (const isolation of ['process', 'none'])
    await it(`stays in its place when the test changes the directory, with ${isolation} isolation`, async () => {
      await project.remove();
      await project.writeTest(
        'value',
        `process.chdir('${project.directory}');
        assert.snapshot('actual', 'value');`
      );

      const { exitCode } = await project.run(`--isolation=${isolation}`);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(await project.readSnapshot('value'), actual);
    });

  for (const runner of ['Jest', 'Vitest', 'Bun'])
    await it(`is read when ${runner} wrote it`, async () => {
      const content = `// ${runner} Snapshot v1, https://example.com\n\nexports[\`value\`] = \`"actual"\`;\n`;
      const { exitCode, content: kept } = await takeValue(content, '', {
        CI: 'true',
      });

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.strictEqual(kept, content, 'Snapshot file');
    });

  await it('is read the same after a checkout with CRLF', async () => {
    const content = actual.replace(/\n/g, '\r\n');
    const { exitCode, content: kept } = await takeValue(content, '', {});

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(kept, content, 'Snapshot file');
  });

  for (const options of ['', '--updateSnapshot'])
    await it(`is never overwritten when it cannot be read, with "${options}"`, async () => {
      const content = `${header}\nexports[\`other\`] = \`1\`;\n\n<<<<<<< HEAD\n`;
      const {
        exitCode,
        output,
        content: kept,
      } = await takeValue(content, options, {});

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        new RegExp(
          `✘ value › ${location} cannot be read: Line 5: .+[^.]\\. Fix it, or delete the file and run the tests again`
        )
      );
      assert.strictEqual(kept, content, 'Snapshot file');
    });
});

await project.remove();

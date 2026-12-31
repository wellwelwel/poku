import { readdir, readFile } from 'node:fs/promises';
import { ext } from '../__utils__/capture-cli.test.js';
import {
  contentOf,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('modes');
const location = project.patternOfSnapshot('value');
const stored = contentOf({ value: '"stored"' });
const actual = contentOf({ value: '"actual"' });
const storedLines = contentOf({ lines: '"first\nstored"' });
const actualByLine = /Actual:\n +"first\n +actual"\n/;
const expectedByLine = /Expected \(.+\):\n +"first\n +stored"\n/;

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
      name: 'different from its entry is rewritten in CI with the flag',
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
      `describe('suite', () => {
        it('changed', () => assert.snapshot('actual', 'value'));
        it('kept', () => assert.snapshot('kept', 'other'));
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
      `describe('suite', () => {
        it('test', () => {
          assert.snapshot(1, ' spaces and > signs ');
          strict.snapshot(2, 'users list');
        });
      });`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      contentOf({ ' spaces and > signs ': '1', 'users list': '2' })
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
      contentOf({ user: '{\n  "step": 1\n}' })
    );
  });

  await it('looks in the file as an assertion prints it', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `class Money { amount = 10; }

      const order = {
        price: new Money(),
        tags: new Set(['new']),
        items: new Map([['shirt', [1, null]]]),
        failure: new Error('out of stock'),
      };

      assert.snapshot(order, 'order');
      assert.strictEqual(order, undefined);`
    );

    const { output } = await project.run();
    const [, indentation, printed] =
      /Actual:\n( +)(\{[\s\S]+?\})\n +Expected:/.exec(output) ?? [];

    assert.strictEqual(
      await project.readSnapshot('value'),
      contentOf({ order: printed.replaceAll(`\n${indentation}`, '\n') })
    );
  });

  await it('keeps the lines and the quotes of a text, and passes again', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `assert.snapshot('<a class="link">\\n  Poku\\n</a>\\n', 'html');`
    );
    await project.run();

    const { exitCode } = await project.run('', { CI: 'true' });

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(
      await project.readSnapshot('value'),
      contentOf({ html: '"<a class="link">\n  Poku\n</a>\n"' })
    );
  });

  await it('tells a line break from the characters that write one', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `assert.snapshot('first\\\\nsecond\\n', 'text');`
    );
    await project.writeSnapshot(
      'value',
      contentOf({ text: '"first\nsecond\n"' })
    );

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(output, /Actual:\n +"first\\\\nsecond\n +"\n/);
  });

  await it('keeps in one line a text inside an object', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `assert.snapshot({ text: 'first\\nsecond' }, 'object');`
    );
    await project.run();

    assert.strictEqual(
      await project.readSnapshot('value'),
      contentOf({ object: '{\n  "text": "first\\\\nsecond"\n}' })
    );
  });

  await it('is printed line by line when it changes', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `assert.snapshot('first\\nactual', 'lines');`
    );
    await project.writeSnapshot('value', storedLines);

    const { output } = await project.run();

    assert.match(output, actualByLine);
    assert.match(output, expectedByLine);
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
      await project.writeSnapshot('value', storedLines);

      const { output } = await project.run('--filter=value');

      assert.match(output, actualByLine);
      assert.match(output, expectedByLine);
    });

  await it('is printed line by line when a capture reports it after its file ended', async () => {
    await project.remove();
    await project.writeTest(
      'first',
      `const captured = await captureAssertions(() =>
        assert.snapshot('first\\nactual', 'lines')
      );

      setTimeout(() => captured.report(), 50);`
    );
    await project.writeTest(
      'second',
      `await it(() => new Promise((resolve) => setTimeout(resolve, 500)));`
    );
    await project.writeSnapshot('first', storedLines);

    const { output } = await project.run('--isolation=none');

    assert.match(output, actualByLine);
    assert.match(output, expectedByLine);
  });

  await it('is printed line by line by each capture that reports it, leaving no serializer behind', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `const take = () => assert.snapshot('first\\nactual', 'lines');
      const captures = [
        await captureAssertions(take),
        await captureAssertions(take),
      ];

      for (const captured of captures) captured.report();

      const serializers = globalThis[Symbol.for('@pokujs/poku.serializers.v1')];

      process.exitCode = 0;
      console.log('serializers left', serializers.size);`
    );
    await project.writeSnapshot('value', storedLines);

    const { output } = await project.run();

    assert.strictEqual(
      output.match(/Actual:\n +"first\n +actual"\n/g)?.length,
      2,
      'Both captures need to print their lines'
    );
    assert.match(output, /serializers left 0/);
  });

  for (const { situation, serializer } of [
    {
      situation: 'accepts every object',
      serializer: `{ test: () => true, serialize: () => '[object]' }`,
    },
    {
      situation: 'does not expect it',
      serializer: `{
        test: () => { throw new Error('unexpected object'); },
        serialize: () => '',
      }`,
    },
  ])
    await it(`is printed line by line when a registered serializer ${situation}`, async () => {
      await project.remove();
      await project.writeTest(
        'value',
        `registerSerializer({ name: 'broad', ...${serializer} });
        assert.snapshot('first\\nactual', 'lines');`
      );
      await project.writeSnapshot('value', storedLines);

      const { output } = await project.run();

      assert.match(output, actualByLine);
      assert.match(output, expectedByLine);
    });

  for (const { situation, body } of [
    {
      situation: 'a failure',
      body: 'try { take(); } catch {}',
    },
    {
      situation: 'a capture reported inside another',
      body: `const outer = await captureAssertions(async () => {
        const inner = await captureAssertions(take);

        inner.report();
      });

      outer.report();`,
    },
    {
      situation: 'a reporter that throws',
      body: `const captured = await captureAssertions(take);

      try {
        captured.report();
      } catch (error) {
        console.log(error.message);
      }`,
    },
  ])
    await it(`leaves the registered serializers as they were after ${situation}`, async () => {
      const config = `${project.directory}/poku.config.js`;
      const hasBrokenReporter = situation === 'a reporter that throws';

      await project.remove();
      await project.write(
        'poku.config.js',
        `import { createReporter } from '../../../../src/modules/plugins.js';

        const onAssertionFailure = () => {
          throw new Error('the reporter broke');
        };

        export default {
          reporter: ${hasBrokenReporter ? 'createReporter({ onAssertionFailure })' : "'poku'"},
        };`
      );
      await project.writeTest(
        'value',
        `const registry = globalThis[Symbol.for('@pokujs/poku.serializers.v1')];
        const take = () => assert.snapshot('actual', 'value');

        for (const name of ['first', 'second'])
          registerSerializer({ name, test: () => false, serialize: () => '' });

        ${body}

        console.log('left', registry.size, [...registry.values()].map(({ name }) => name).join());`
      );
      await project.writeSnapshot('value', stored);

      const { output } = await project.run(
        `--isolation=none --config=${config}`
      );

      assert.match(
        output,
        hasBrokenReporter ? /the reporter broke/ : /Actual:\n +"actual"\n/
      );
      assert.match(output, /left 2 first,second/);
    });

  await it('does not change how other assertions print theirs', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `it(() => assert.snapshot('actual', 'value'));
      it(() => assert.strictEqual('first\\nsecond', 'third'));`
    );
    await project.writeSnapshot('value', stored);

    const { output } = await project.run();

    assert.match(output, /Actual:\n +"first\\nsecond"\n/);
  });

  for (const { situation, options, env } of [
    { situation: 'locally', options: '', env: {} },
    { situation: 'in CI', options: '', env: { CI: 'true' } },
    { situation: 'with the flag', options: '--updateSnapshot', env: {} },
  ])
    await it(`is not stored when a registered serializer does not return a string, ${situation}`, async () => {
      await project.remove();
      await project.writeTest(
        'value',
        `class Money {}

        const check = (name, returned, assertion) =>
          it(() => {
            const dispose = registerSerializer({
              name,
              test: (value) => value instanceof Money,
              serialize: () => returned,
            });

            try {
              assertion();
            } finally {
              dispose();
            }
          });

        check('nothing', undefined, () => assert.snapshot(new Money(), 'a'));
        check('count', 42, () => assert.snapshot(new Money(), 'b'));
        check('record', {}, () => assert.snapshot(new Money(), 'c'));
        check('nested', undefined, () =>
          assert.snapshot({ price: new Money() }, 'd')
        );
        check('difference', undefined, () =>
          assert.deepStrictEqual(new Money(), 1)
        );`
      );

      const { exitCode, output } = await project.run(options, env);
      const reasons = output.match(
        /(?<=TypeError: The serializer )"\w+" must return a string, but it returned \w+/g
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.deepStrictEqual(
        Array.from(new Set(reasons)),
        [
          '"nothing" must return a string, but it returned undefined',
          '"count" must return a string, but it returned number',
          '"record" must return a string, but it returned object',
          '"nested" must return a string, but it returned undefined',
          '"difference" must return a string, but it returned undefined',
        ],
        'Each one needs its reason'
      );
      assert.strictEqual(await project.readSnapshot('value'), undefined);
    });

  await it('is not stored when a registered serializer does not return a string for what toJSON returns', async () => {
    await project.remove();
    await project.writeTest(
      'value',
      `class Money {}

      class Cart {
        id = 1;
        #total = new Money();

        toJSON() {
          return { id: this.id, total: this.#total };
        }
      }

      registerSerializer({
        name: 'money',
        test: (value) => value instanceof Money,
        serialize: () => {},
      });

      assert.snapshot(new Cart(), 'cart');`
    );

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      /TypeError: The serializer "money" must return a string, but it returned undefined/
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
      contentOf({ price: '$10' })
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
      contentOf({ one: '1' })
    );
    assert.deepStrictEqual(await readdir(`${project.directory}/helpers`), [
      `take.${ext}`,
    ]);
  });

  await it('stays beside the script of a worker that takes the snapshot', async () => {
    await project.remove();
    await project.write(
      `workers/take.${ext}`,
      `import { assert } from '../../../../../src/modules/index.js';

      assert.snapshot('from the worker', 'value');`
    );
    await project.writeTest(
      'value',
      `import { Worker } from 'node:worker_threads';

      assert.snapshot('from the test', 'value');

      await new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./workers/take.${ext}', import.meta.url));

        worker.on('error', reject);
        worker.on('exit', resolve);
      });`
    );

    const { exitCode, output } = await project.run();

    if (exitCode !== 0) console.log(output);

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(
      await readFile(
        `${project.directory}/workers/__snapshots__/take.${ext}.snap`,
        'utf8'
      ),
      contentOf({ value: '"from the worker"' })
    );
    assert.strictEqual(
      await project.readSnapshot('value'),
      contentOf({ value: '"from the test"' })
    );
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

  for (const { situation, content, problem } of [
    {
      situation: 'it is damaged',
      content: `${contentOf({ other: '1' })}\n<<<<<<< HEAD\n`,
      problem: 'Line 5: a merge conflict was not resolved',
    },
    {
      situation: 'it is not a snapshot of Poku',
      content: 'notes: keep this file\n',
      problem: 'Line 1: this is not a snapshot of Poku, .+',
    },
  ])
    for (const options of ['', '--updateSnapshot'])
      await it(`is never overwritten when ${situation}, with "${options}"`, async () => {
        const {
          exitCode,
          output,
          content: kept,
        } = await takeValue(content, options, {});

        assert.strictEqual(exitCode, 1, 'Exit code');
        assert.match(
          output,
          new RegExp(
            `✘ value › ${location} cannot be read: ${problem}\\. Fix it, or delete the file and run the tests again`
          )
        );
        assert.strictEqual(kept, content, 'Snapshot file');
      });
});

await project.remove();

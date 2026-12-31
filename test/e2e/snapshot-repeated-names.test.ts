import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('repeated-names');

const runBody = async (body: string, isolation: string, options = '') => {
  await project.remove();
  await project.writeTest('names', body);

  const { exitCode, output } = await project.run(
    `--isolation=${isolation} ${options}`
  );
  const content = (await project.readSnapshot('names')) ?? '';
  const entries = content.match(/^exports.*$/gm) ?? [];

  return { exitCode, output, entries };
};

for (const isolation of ['process', 'none']) {
  await describe(`A repeated name with ${isolation} isolation`, async () => {
    await it('passes with the same value, in a single entry', async () => {
      const { exitCode, entries } = await runBody(
        `it(() => assert.snapshot(1, 'total'));
        it(() => assert.snapshot(1, 'total'));`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`total`] = `1`;'], 'Entries');
    });

    for (const options of ['', '--updateSnapshot'])
      await it(`fails with another value, with "${options}"`, async () => {
        const { exitCode, output, entries } = await runBody(
          `it(() => assert.snapshot(1, 'total'));
          it(() => assert.snapshot(2, 'total'));`,
          isolation,
          options
        );

        assert.strictEqual(exitCode, 1, 'Exit code');
        assert.match(
          output,
          /✘ total › Name already used in this run for another value/
        );
        assert.deepStrictEqual(entries, ['exports[`total`] = `1`;'], 'Entries');
      });
  });

  await describe(`A new attempt with ${isolation} isolation`, async () => {
    await it('replaces the value of the previous one', async () => {
      const { exitCode, entries } = await runBody(
        `let attempt = 0;

        await retry(3, () => {
          it('polls', () => {
            attempt++;
            assert.snapshot(attempt, 'attempt');
            assert.strictEqual(attempt, 3);
          });
        });`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`attempt`] = `3`;'], 'Entries');
    });

    await it('leaves out a name that only the previous one used', async () => {
      const { exitCode, entries } = await runBody(
        `let attempt = 0;

        await it('polls', async () => {
          await retry(2, () => {
            attempt++;
            assert.snapshot(attempt, \`attempt \${attempt}\`);
            assert.strictEqual(attempt, 2);
          });
        });`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(
        entries,
        ['exports[`attempt 2`] = `2`;'],
        'Entries'
      );
    });

    await it('starts over what a nested retry had taken', async () => {
      const { exitCode, entries } = await runBody(
        `let attempt = 0;

        await retry(2, async () => {
          await retry(2, () => {
            attempt++;
            assert.snapshot(attempt, 'attempt');
            if (attempt < 4) throw new Error('not yet');
          });
        });`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`attempt`] = `4`;'], 'Entries');
    });

    for (const situation of ['before', 'after'])
      await it(`keeps the name that something outside took ${situation} the previous one`, async () => {
        const takeOutside = "assert.snapshot('value', 'shared');";
        const { exitCode, entries } = await runBody(
          `let attempt = 0;
          let failFirst;

          const canFail = new Promise((resolve) => {
            failFirst = resolve;
          });

          ${situation === 'before' ? takeOutside : ''}

          const retried = retry(2, async () => {
            attempt++;

            if (attempt === 2) return;

            assert.snapshot('value', 'shared');
            await canFail;
            throw new Error('not yet');
          });

          ${situation === 'after' ? takeOutside : ''}

          failFirst();
          await retried;`,
          isolation
        );

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.deepStrictEqual(
          entries,
          ['exports[`shared`] = `"value"`;'],
          'Entries'
        );
      });

    await it('keeps what was taken outside the retry', async () => {
      const { exitCode, output, entries } = await runBody(
        `let attempt = 0;

        assert.snapshot(1, 'attempt');

        await retry(2, () => {
          attempt++;
          assert.snapshot(attempt, 'attempt');
          assert.strictEqual(attempt, 2);
        });`,
        isolation
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ attempt › Name already used in this run/);
      assert.deepStrictEqual(entries, ['exports[`attempt`] = `1`;'], 'Entries');
    });
  });

  await describe(`A capture with ${isolation} isolation`, async () => {
    await it('leaves nothing behind when it is discarded', async () => {
      const { exitCode, output, entries } = await runBody(
        `await captureAssertions(() => assert.snapshot(1, 'total'));
        assert.snapshot(2, 'total');`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(output.match(/✔ total/g), ['✔ total'], 'Reports');
      assert.deepStrictEqual(entries, ['exports[`total`] = `2`;'], 'Entries');
    });

    await it('leaves nothing behind when the one around it is discarded', async () => {
      const { exitCode, entries } = await runBody(
        `await captureAssertions(async () => {
          const inner = await captureAssertions(() => assert.snapshot(1, 'inner'));

          inner.report();
        });
        assert.snapshot(2, 'outer');`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`outer`] = `2`;'], 'Entries');
    });

    await it('stores its snapshots when it is reported', async () => {
      const { exitCode, entries } = await runBody(
        `const captured = await captureAssertions(() => assert.snapshot(1, 'total'));

        captured.report();`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`total`] = `1`;'], 'Entries');
    });

    await it('knows the names that it has already taken', async () => {
      const { output } = await runBody(
        `const captured = await captureAssertions(() => {
          assert.snapshot(1, 'total');
          assert.snapshot(2, 'total');
        });

        console.log(\`the capture \${captured.status}\`);
        captured.report();`,
        isolation
      );

      assert.match(output, /the capture failed/);
      assert.match(output, /✘ total › Name already used in this run/);
    });

    await it('knows the names of the captures around it', async () => {
      const { exitCode, output } = await runBody(
        `await captureAssertions(async () => {
          assert.snapshot(1, 'total');

          await captureAssertions(async () => {
            const inner = await captureAssertions(() =>
              assert.snapshot(2, 'total')
            );

            console.log(\`the inner capture \${inner.status}\`);
          });
        });`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.match(output, /the inner capture failed/);
    });

    await it('replaces the value of an attempt that it retries', async () => {
      const { exitCode, entries } = await runBody(
        `let attempt = 0;

        const captured = await captureAssertions(() =>
          retry(2, () => {
            attempt++;
            assert.snapshot(attempt, 'attempt');
            assert.strictEqual(attempt, 2);
          })
        );

        captured.report();`,
        isolation
      );

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.deepStrictEqual(entries, ['exports[`attempt`] = `2`;'], 'Entries');
    });

    await it('reports only the failure of a name that another one used, where the test was', async () => {
      await project.remove();
      await project.write(
        'poku.config.js',
        `import { createReporter } from '../../../../src/modules/plugins.js';

        const print = (event) => ({ message, assertOptions }) =>
          console.log(event, message ?? assertOptions.message);

        export default {
          reporter: createReporter({
            onAssertionSuccess: print('succeeded:'),
            onAssertionFailure: print('failed:'),
          }),
        };`
      );
      await project.writeTest(
        'names',
        `const captures = [];

        await describe('suite', async () => {
          await it('test', async () => {
            assert.ok(true, 'beside');

            for (const value of [1, 2])
              captures.push(
                await captureAssertions(() => assert.snapshot(value, 'total'))
              );
          });
        });

        for (const captured of captures) captured.report();

        process.exitCode = 0;`
      );

      const printed = await project.run(`--isolation=${isolation}`);
      const received = await project.run(
        `--isolation=none --updateSnapshot --config=${project.directory}/poku.config.js`
      );
      const indentations =
        printed.output.match(/^ +(?=[✔✘] (beside|total))/gm) ?? [];

      assert.deepStrictEqual(
        received.output.match(/(succeeded|failed): total/g),
        ['succeeded: total', 'failed: total'],
        'Events of the reporter'
      );
      assert.strictEqual(indentations.length, 3, 'Lines of the test');
      assert.strictEqual(
        new Set(indentations).size,
        1,
        'All of them need the depth of the test'
      );
    });

    await it('fails when another one reported the same name with another value', async () => {
      const { exitCode, output, entries } = await runBody(
        `const captures = await Promise.all([
          captureAssertions(() => assert.snapshot(1, 'total')),
          captureAssertions(() => assert.snapshot(2, 'total')),
        ]);

        for (const captured of captures) captured.report();`,
        isolation
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(output, /✘ total › Name already used in this run/);
      assert.deepStrictEqual(entries, ['exports[`total`] = `1`;'], 'Entries');
    });
  });
}

await it('A reporter that throws at a captured name fails the file with its error', async () => {
  await project.remove();
  await project.write(
    'poku.config.js',
    `import { createReporter } from '../../../../src/modules/plugins.js';

    export default {
      reporter: createReporter({
        onAssertionSuccess: () => {
          throw new Error('the reporter broke');
        },
      }),
    };`
  );
  await project.writeTest(
    'names',
    `const captured = await captureAssertions(() => assert.snapshot(1, 'total'));

    captured.report();`
  );

  const { exitCode, output } = await project.run(
    `--isolation=none --config=${project.directory}/poku.config.js`
  );

  assert.strictEqual(exitCode, 1, 'Exit code');
  assert.match(output, /Error: the reporter broke/);
});

await project.remove();

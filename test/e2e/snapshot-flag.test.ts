import { ext, inspectPoku } from '../__utils__/capture-cli.test.js';
import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('flag');
const header =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot\n';
const stored = `${header}\nexports[\`value\`] = \`"stored"\`;\n`;
const updated = `${header}\nexports[\`value\`] = \`"actual"\`;\n`;

const enforce = (options: string) =>
  inspectPoku(`--enforce ${options}`, { cwd: project.directory });

const prepare = async () => {
  await project.remove();
  await project.writeTest('value', `assert.snapshot('actual', 'value');`);
  await project.writeSnapshot('value', stored);
};

await describe('The flag that updates snapshots', async () => {
  await it('is in the help', async () => {
    const { stdout } = await inspectPoku('--help');

    assert.match(stdout, /--updateSnapshot, -u /);
  });

  for (const flag of ['--updateSnapshot', '-u']) {
    await it(`is accepted by --enforce as ${flag}`, async () => {
      const { exitCode, stdout } = await enforce(flag);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.doesNotMatch(stdout, /unrecognized flag/);
    });

    await it(`is refused by --enforce as ${flag} with a value`, async () => {
      const { exitCode, stdout } = await enforce(`${flag}=true`);

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        stdout,
        new RegExp(`${flag}: this flag shouldn't receive a value`)
      );
    });
  }
});

await describe('Updating with the command of Poku', async () => {
  for (const isolation of ['process', 'none'])
    for (const flag of ['--updateSnapshot', '-u'])
      await it(`works with ${flag}, with ${isolation} isolation`, async () => {
        await prepare();

        const { exitCode } = await project.run(
          `--isolation=${isolation} ${flag}`
        );

        assert.strictEqual(exitCode, 0, 'Exit code');
        assert.strictEqual(await project.readSnapshot('value'), updated);
      });
});

await describe('Updating without the command of Poku', async () => {
  for (const isolation of ['process', 'none'])
    for (const { situation, flag, exitCode, content } of [
      {
        situation: 'works with --updateSnapshot',
        flag: '--updateSnapshot',
        exitCode: 0,
        content: updated,
      },
      {
        situation: 'leaves -u to the script',
        flag: '-u',
        exitCode: 1,
        content: stored,
      },
    ])
      await it(`${situation} in a script that calls poku(), with ${isolation} isolation`, async () => {
        await prepare();
        await project.write(
          `run.${ext}`,
          `import { poku } from '../../../../src/modules/index.js';

          await poku('${project.directory}', {
            isolation: '${isolation}',
            deno: { allow: ['all'] },
          });`
        );

        const run = await project.runDirectly('run', flag);

        assert.strictEqual(run.exitCode, exitCode, 'Exit code');
        assert.strictEqual(await project.readSnapshot('value'), content);
      });

  await it('works with --updateSnapshot in the test file itself', async () => {
    await prepare();

    const run = await project.runDirectly('value.test', '--updateSnapshot');

    assert.strictEqual(run.exitCode, 0, 'Exit code');
    assert.strictEqual(await project.readSnapshot('value'), updated);
  });
});

await project.remove();

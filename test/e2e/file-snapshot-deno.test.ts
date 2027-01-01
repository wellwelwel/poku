import { createSnapshotProject } from '../__utils__/snapshot-project.test.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';

if (GLOBAL.runtime !== 'deno') skip('Skipping for non-Deno platforms');

const project = await createSnapshotProject('file-deno', {
  isDenoAllowedToWrite: false,
});
const page = 'pages/home.html';

await project.writeTest('page', `assert.fileSnapshot('home', './${page}');`);

await describe('A file that Deno refuses to write', async () => {
  for (const [isolation, advice] of [
    ['process', '--denoAllow=read,write,env,run,net'],
    ['none', 'in the command that runs Poku, with --allow-write'],
  ])
    await it(`says how to allow it with ${isolation} isolation`, async () => {
      const { exitCode, output } = await project.run(
        `--isolation=${isolation}`
      );

      assert.strictEqual(exitCode, 1, 'Exit code');
      assert.match(
        output,
        new RegExp(
          `✘ Not written to ${project.patternOf(page)}: Deno has no permission to write it\\. .+${advice}`
        )
      );
      assert.strictEqual(await project.read(page), undefined);
    });

  await it('is written with the permission that the message asks for, and compared without it', async () => {
    const writing = await project.run('--denoAllow=read,write,env,run,net');
    const comparing = await project.run();

    assert.strictEqual(writing.exitCode, 0, 'Writing');
    assert.strictEqual(comparing.exitCode, 0, 'Comparing');
    assert.strictEqual(await project.read(page), 'home');
  });

  await it('is updated with the permission for only that file', async () => {
    await project.write(page, 'old');

    const { exitCode } = await project.run(
      `--updateSnapshot --denoAllow=read,env,run,net,write=${project.directory}/${page}`
    );

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(await project.read(page), 'home');
  });
});

await describe('A file that cannot be read', async () => {
  await it('says how to allow it when Deno refuses', async () => {
    await project.write(page, 'home');

    const { exitCode, output } = await project.run(
      `--denoAllow=all --denoDeny=read=${project.directory}/pages`
    );

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      new RegExp(
        `✘ ${project.patternOf(page)} cannot be read: Deno has no permission to read it\\. .+--denoAllow=read`
      )
    );
  });

  await it('says only the reason when the system refuses', async () => {
    await project.writeTest(
      'page',
      `import fs from 'node:fs';

      fs.openSync = () => {
        throw new Deno.errors.PermissionDenied('refused by the system');
      };
      assert.fileSnapshot('home', './${page}');`
    );

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      new RegExp(
        `✘ ${project.patternOf(page)} cannot be read: refused by the system\n`
      )
    );
  });
});

await project.remove();

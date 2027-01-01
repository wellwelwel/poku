import { ext } from '../__utils__/capture-cli.test.js';
import {
  contentOf,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';

if (GLOBAL.runtime !== 'deno') skip('Skipping for non-Deno platforms');

const project = await createSnapshotProject('deno', {
  isDenoAllowedToWrite: false,
});

await project.writeTest('users', `assert.snapshot(1, 'total');`);

await describe('A snapshot that Deno refuses to write', async () => {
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
          `✘ total › Not written to .+: Deno has no permission to write it\\. .+${advice}`
        )
      );
      assert.strictEqual(await project.readSnapshot('users'), undefined);
    });

  await it('is written with the permission that the message asks for', async () => {
    const { exitCode } = await project.run(
      '--denoAllow=read,write,env,run,net'
    );

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.match(
      (await project.readSnapshot('users')) ?? '',
      /exports\[`total`\] = `1`;/
    );
  });

  await it('is updated with the permission for only its file', async () => {
    await project.writeSnapshot('users', contentOf({ total: '2' }));

    const { exitCode } = await project.run(
      `--updateSnapshot --denoAllow=read,env,run,net,write=${project.directory}/__snapshots__/users.test.${ext}.snap`
    );

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.strictEqual(
      await project.readSnapshot('users'),
      contentOf({ total: '1' })
    );
  });
});

await describe('A snapshot that cannot be read', async () => {
  await it('says how to allow it when Deno refuses', async () => {
    await project.writeSnapshot('users', contentOf({ total: '1' }));

    const { exitCode, output } = await project.run(
      `--denoAllow=all --denoDeny=read=${project.directory}/__snapshots__`
    );

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      new RegExp(
        `✘ total › ${project.patternOfSnapshot('users')} cannot be read: Deno has no permission to read it\\. .+--denoAllow=read`
      )
    );
  });

  await it('says only the reason when the system refuses', async () => {
    await project.writeTest(
      'users',
      `import fs from 'node:fs';

      const { readFileSync } = fs;

      fs.readFileSync = (path, options) => {
        if (path.endsWith('.snap'))
          throw new Deno.errors.PermissionDenied('refused by the system');

        return readFileSync(path, options);
      };
      assert.snapshot(1, 'total');`
    );

    const { exitCode, output } = await project.run();

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(
      output,
      new RegExp(
        `✘ total › ${project.patternOfSnapshot('users')} cannot be read: refused by the system\n`
      )
    );
  });
});

await project.remove();

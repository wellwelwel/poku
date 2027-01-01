import { readdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { ext } from '../__utils__/capture-cli.test.js';
import {
  contentOf,
  createSnapshotProject,
} from '../__utils__/snapshot-project.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const project = await createSnapshotProject('workers');

await describe('Two workers that write the same file at the same time', async () => {
  for (const { assertion, call, path, content } of [
    {
      assertion: 'assert.snapshot',
      call: `assert.snapshot(1, 'total');`,
      path: `workers/__snapshots__/take.${ext}.snap`,
      content: contentOf({ total: '1' }),
    },
    {
      assertion: 'assert.fileSnapshot',
      call: `assert.fileSnapshot('text', './pages/home.html');`,
      path: 'workers/pages/home.html',
      content: 'text',
    },
  ])
    await it(`both succeed with ${assertion}, even with the same random values`, async () => {
      await project.remove();
      await project.write(
        `workers/take.${ext}`,
        `import fs from 'node:fs';
        import { workerData as turns } from 'node:worker_threads';
        import { assert } from '../../../../../src/modules/index.js';

        const { renameSync } = fs;

        fs.renameSync = (from, to) => {
          const isFirst = Atomics.add(turns, 0, 1) === 0;

          if (isFirst) Atomics.wait(turns, 1, 0, 5000);

          renameSync(from, to);
          Atomics.store(turns, 1, 1);
          Atomics.notify(turns, 1);
        };
        Math.random = () => 0.5;
        ${call}`
      );
      await project.writeTest(
        'workers',
        `import { Worker } from 'node:worker_threads';

        const workerData = new Int32Array(new SharedArrayBuffer(8));
        const runWorker = () =>
          new Promise((resolve, reject) => {
            const worker = new Worker(new URL('./workers/take.${ext}', import.meta.url), { workerData });

            worker.on('error', reject);
            worker.on('exit', resolve);
          });

        assert.deepStrictEqual(
          await Promise.all([runWorker(), runWorker()]),
          [0, 0],
          'Exit codes of the workers'
        );
        assert.strictEqual(workerData[0], 2, 'Files in place at the same time');`
      );

      const { exitCode, output } = await project.run();
      const folder = await readdir(`${project.directory}/${dirname(path)}`);

      assert.strictEqual(exitCode, 0, 'Exit code');
      assert.doesNotMatch(output, /Snapshots not written/);
      assert.strictEqual(await project.read(path), content);
      assert.strictEqual(folder.length, 1, 'Nothing is left behind');
    });
});

await project.remove();

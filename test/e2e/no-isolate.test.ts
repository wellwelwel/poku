import { mkdir, rm, symlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import {
  inspectPoku,
  isBuild,
  stripAnsi,
} from '../__utils__/capture-cli.test.js';
import { reportLines } from '../__utils__/report-lines.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';

if (isBuild) skip();

describe('--isolation=none', async () => {
  await it('passing test via CLI flag', async () => {
    const results = await inspectPoku(
      '--debug --isolation=none --filter=pass',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    if (results.exitCode !== 0) {
      console.log(results.stdout);
      console.log(results.stderr);
    }

    assert.strictEqual(results.exitCode, 0, 'Exit code needs to be 0');
  });

  await it('failing test via CLI flag', async () => {
    const results = await inspectPoku(
      '--debug --isolation=none --filter=fail',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('detects process.exitCode failure', async () => {
    const results = await inspectPoku(
      '--debug --isolation=none --filter=exit-code',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('timeout via CLI flag', async () => {
    const results = await inspectPoku(
      '--debug --isolation=none --filter=timeout --timeout=500',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('timeout message (ESM)', async () => {
    const results = await inspectPoku(
      '--debug --isolation=none --filter=slow-timeout --timeout=500',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
    assert(results.stdout.includes('Timeout'), 'Needs to show Timeout message');
  });

  await it('timeout message only once for a file with an open test', async () => {
    const { stdout } = await inspectPoku(
      '--isolation=none --filter=hanging --timeout=500',
      { cwd: 'test/__fixtures__/e2e/no-isolate' }
    );
    const [fileResult] = stdout.split('test file(s) failed');

    assert.strictEqual(
      fileResult.match(/Timeout: test file exceeded/g)?.length,
      1,
      'The time limit needs to be reported once'
    );
  });

  await it('quiet mode via CLI flag', async () => {
    const results = await inspectPoku(
      '--quiet --isolation=none --filter=pass',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 0, 'Exit code needs to be 0');
    assert.strictEqual(results.stdout, '', 'No output in quiet mode');
  });

  await it('top-level throw', async () => {
    const results = await inspectPoku('throw.test.ts --isolation=none', {
      cwd: 'test/__fixtures__/e2e/no-isolate',
    });

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('uncaughtException (async throw)', async () => {
    const results = await inspectPoku('uncaught.test.mts --isolation=none', {
      cwd: 'test/__fixtures__/e2e/no-isolate',
    });

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
    assert(
      (results.stdout + results.stderr).includes('uncaughtException'),
      'Needs to show uncaughtException message'
    );
  });

  await it('uncaughtException in a test left behind by the previous file', async () => {
    const { stdout } = await inspectPoku(
      '--isolation=none no-isolate/late-uncaught.test.mts in-process-nested-run/nested/slow',
      { cwd: 'test/__fixtures__/e2e' }
    );
    const lateTest = reportLines(stdout).find((line) =>
      line.includes('● late test')
    );

    assert.strictEqual(
      lateTest?.trim(),
      '● late test [fail]',
      'The test needs to receive its own uncaught error'
    );
  });

  await it('beforeEach failure', async () => {
    const results = await inspectPoku(
      'before-each-fail.test.ts --isolation=none',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('afterEach failure', async () => {
    const results = await inspectPoku(
      'after-each-fail.test.ts --isolation=none',
      {
        cwd: 'test/__fixtures__/e2e/no-isolate',
      }
    );

    assert.strictEqual(results.exitCode, 1, 'Exit code needs to be 1');
  });

  await it('same file more than once, through a link', async () => {
    const link = 'test/__fixtures__/.temp/no-isolate';
    const file = `${link}/exit-code.test.ts`;

    await mkdir(dirname(link), { recursive: true });
    await rm(link, { force: true });
    await symlink(
      resolve('test/__fixtures__/e2e/no-isolate'),
      link,
      'junction'
    );

    const { stdout } = await inspectPoku(`${file} ${file} --isolation=none`);

    await rm(link);

    assert.match(
      stripAnsi(stdout),
      /PASS › 0 +FAIL › 2/,
      'The file needs to fail each time'
    );
  });

  await it('via config file', async () => {
    const results = await inspectPoku('', {
      cwd: 'test/__fixtures__/e2e/no-isolate-config',
    });

    if (results.exitCode !== 0) {
      console.log(results.stdout);
      console.log(results.stderr);
    }

    assert.strictEqual(results.exitCode, 0, 'Exit code needs to be 0');
    assert(
      /isolation.+none/.test(results.stdout),
      'CLI needs to have "isolation" set to "none"'
    );
  });
});

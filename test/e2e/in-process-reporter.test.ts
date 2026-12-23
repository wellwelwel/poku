import {
  inspectPoku,
  isBuild,
  stripAnsi,
} from '../__utils__/capture-cli.test.js';
import { receivedEvents } from '../__utils__/received-events.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { skip } from '../../src/modules/helpers/skip.js';

if (isBuild) skip();

const runInProcess = (config: string, file: string) =>
  inspectPoku(`--config=${config}.config.js --isolation=none ${file}.test.ts`, {
    cwd: 'test/__fixtures__/e2e/in-process-reporter',
  });

await describe('Configured reporter with --isolation=none', async () => {
  await it('receives the success of an assertion', async () => {
    const { exitCode, stdout } = await runInProcess(
      'with-assertion-hooks',
      'passing'
    );

    assert.strictEqual(exitCode, 0, 'A passing file needs to exit with 0');
    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'test start: passing test',
        'success: passing assertion',
        'test end: passing test',
        'file passed: true',
      ],
      'The assertion needs to reach the reporter that receives the test'
    );
  });

  await it('receives the failure of an assertion', async () => {
    const { exitCode, stdout } = await runInProcess(
      'with-assertion-hooks',
      'failing'
    );

    assert.strictEqual(exitCode, 1, 'A failing file needs to exit with 1');
    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'test start: failing test',
        'failure: failing assertion',
        'test end: failing test',
        'file passed: false',
      ],
      'The assertion needs to reach the reporter that receives the test'
    );
  });

  await it('receives captured assertions only when the capture reports them', async () => {
    const { exitCode, stdout } = await runInProcess(
      'with-assertion-hooks',
      'captured'
    );

    assert.strictEqual(exitCode, 1, 'A reported failure needs to exit with 1');
    assert.deepStrictEqual(
      receivedEvents(stdout),
      [
        'success: assertion before the report',
        'test start: captured test',
        'success: captured assertion',
        'test end: captured test',
        'failure: captured failure',
        'file passed: false',
      ],
      'A discarded assertion must not reach the reporter'
    );
  });
});

await describe('Reporter without assertion hooks with --isolation=none', async () => {
  await it('leaves a passing assertion to the default reporter', async () => {
    const { exitCode, stdout } = await runInProcess(
      'without-assertion-hooks',
      'passing'
    );

    assert.strictEqual(exitCode, 0, 'A passing file needs to exit with 0');
    assert.match(
      stripAnsi(stdout),
      /✔ passing assertion/,
      'The default reporter needs to print the assertion'
    );
  });

  await it('leaves a failing assertion to the default reporter', async () => {
    const { exitCode, stdout } = await runInProcess(
      'without-assertion-hooks',
      'failing'
    );

    assert.strictEqual(exitCode, 1, 'A failing file needs to exit with 1');
    assert.match(
      stripAnsi(stdout),
      /✘ failing assertion/,
      'The default reporter needs to print the assertion'
    );
  });

  await it('leaves an assertion that runs after its file to the default reporter', async () => {
    const { exitCode, stdout } = await runInProcess('late', 'late');

    assert.strictEqual(exitCode, 0, 'A passing assertion needs to exit with 0');
    assert.match(
      stripAnsi(stdout),
      /✔ late assertion/,
      'The default reporter needs to print the assertion'
    );
  });
});

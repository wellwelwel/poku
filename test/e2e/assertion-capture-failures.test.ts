import { ext, inspectPoku, stripAnsi } from '../__utils__/capture-cli.test.js';
import { runCaptureFixture } from '../__utils__/run-capture-fixture.test.js';
import { assert, describe, it } from '../../src/modules/index.js';

const run = (scenario: string, isolation: string, failure = '') =>
  runCaptureFixture('captured-failures', isolation, {
    CAPTURE_SCENARIO: scenario,
    CAPTURE_FAILURE: failure,
  });

const matchDirectRun = async (
  direct: string,
  reported: string,
  isolation: string,
  failure: string
) => {
  const [expected, actual] = await Promise.all([
    run(direct, isolation, failure),
    run(reported, isolation, failure),
  ]);

  assert.match(
    expected.events.join('\n'),
    /● enclosing suite \[fail\]/,
    'A direct run needs to show the failure'
  );
  assert.deepStrictEqual(
    actual,
    expected,
    'A reported capture needs to have the result of a direct run'
  );
};

await describe('Failures inside an assertion capture', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { failure, description } of [
      { failure: 'suite-assertion', description: 'a suite' },
      {
        failure: 'suite-node-assertion',
        description: 'a node:assert assertion in a suite',
      },
      {
        failure: 'suite-native-error',
        description: 'a native error in a suite',
      },
      { failure: 'suite-test', description: 'a test in a suite' },
      { failure: 'nested-suite', description: 'a suite in a suite' },
      { failure: 'test-suite', description: 'a suite in a test' },
      {
        failure: 'test-node-assertion',
        description: 'a node:assert assertion in a test',
      },
      {
        failure: 'swallowed-retry',
        description: 'a retry whose error is swallowed',
      },
      {
        failure: 'exhausted-retry',
        description: 'a retry that comes before a test',
      },
    ]) {
      await it(`from ${description} match a direct run when reported with ${isolation} isolation`, () =>
        matchDirectRun('direct', 'report', isolation, failure));
    }

    for (const { failure, description } of [
      { failure: 'suite-assertion', description: 'a suite' },
      { failure: 'nested-suite', description: 'a suite in a suite' },
    ]) {
      await it(`from ${description} match a direct run when reported inside a retry with ${isolation} isolation`, () =>
        matchDirectRun('direct-retry', 'report-retry', isolation, failure));
    }

    await it(`leave no trace when discarded with ${isolation} isolation`, async () => {
      const [empty, discarded] = await Promise.all([
        run('empty', isolation),
        run('discard', isolation),
      ]);

      assert.match(
        empty.events.join('\n'),
        /● enclosing suite \[success\]/,
        'A run without captures needs to pass'
      );
      assert.deepStrictEqual(
        discarded,
        empty,
        'A discarded capture needs to have the result of a run without it'
      );
    });
  }
});

await describe('Skip inside an assertion capture', async () => {
  await it('marks the file as skipped and prints the reason', async () => {
    const { exitCode, stdout } = await inspectPoku(
      `test/__fixtures__/integration/assertion-capture/captured-skip.test.${ext}`
    );
    const output = stripAnsi(stdout);

    assert.strictEqual(exitCode, 0, 'A skipped file needs to exit with 0');
    assert.match(
      output,
      /◯ reason of the skip/,
      'The reason needs to be printed'
    );
    assert.match(output, /SKIP › 1/, 'The file needs to count as skipped');
  });
});

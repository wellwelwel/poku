import { runCaptureFixture } from '../__utils__/run-capture-fixture.test.js';
import { assert, describe, it } from '../../src/modules/index.js';

const failedSuite = ['◌ suite', '✘ failed assertion [fail]', '● suite [fail]'];

const recoveredRetry = [
  '↻ Retry 1/2',
  ...failedSuite,
  '↻ Retry 2/2',
  '✔ Retry succeeded [success]',
];

const insideTest = (events: string[], result: 'success' | 'fail') => [
  '◌ enclosing suite',
  '◌ enclosing test',
  ...events,
  `● enclosing test [${result}]`,
  `● enclosing suite [${result}]`,
];

await describe('Code around an assertion capture', async () => {
  for (const isolation of ['process', 'none']) {
    for (const { scenario, description, exitCode, events } of [
      {
        scenario: 'beside-retry',
        description: 'keeps a failure that happens beside a captured retry',
        exitCode: 1,
        events: ['◌ test', '✘ failed assertion [fail]', '● test [fail]'],
      },
      {
        scenario: 'beside-test',
        description: 'keeps a failure that happens beside a captured test',
        exitCode: 1,
        events: insideTest(failedSuite, 'fail'),
      },
      {
        scenario: 'beside-test-report',
        description:
          'does not blame a captured test for a suite that fails beside it',
        exitCode: 1,
        events: insideTest(
          [...failedSuite, '◌ captured test', '● captured test [success]'],
          'fail'
        ),
      },
      {
        scenario: 'exit-report',
        description: 'fails a captured suite that exits with a failure',
        exitCode: 1,
        events: ['◌ captured suite', '● captured suite [fail]'],
      },
      {
        scenario: 'uncaught-after-suite',
        description:
          'keeps an uncaught error of a test that outlives a captured suite',
        exitCode: 1,
        events: ['◌ test', '● test [fail]'],
      },
      {
        scenario: 'uncaught-discard',
        description: 'fails with an uncaught error even when it is discarded',
        exitCode: 1,
        events: insideTest([], 'fail'),
      },
      {
        scenario: 'uncaught-report',
        description: 'fails with an uncaught error that is reported',
        exitCode: 1,
        events: insideTest(
          ['◌ captured test', '● captured test [fail]'],
          'fail'
        ),
      },
      {
        scenario: 'rejection-discard',
        description:
          'fails with an unhandled rejection even when it is discarded',
        exitCode: 1,
        events: insideTest([], 'fail'),
      },
      {
        scenario: 'rejection-report',
        description: 'fails with an unhandled rejection that is reported',
        exitCode: 1,
        events: insideTest(
          ['◌ captured test', '● captured test [fail]'],
          'fail'
        ),
      },
      {
        scenario: 'uncaught-nested',
        description:
          'fails a captured test with the uncaught error of a capture discarded in it',
        exitCode: 1,
        events: insideTest(
          ['◌ captured test', '● captured test [fail]'],
          'fail'
        ),
      },
      {
        scenario: 'uncaught-retry',
        description:
          'does not repeat an attempt that discards an uncaught error',
        exitCode: 1,
        events: ['↻ Retry 1/2'],
      },
      {
        scenario: 'rejection-retry',
        description:
          'does not repeat an attempt that discards an unhandled rejection',
        exitCode: 1,
        events: ['↻ Retry 1/2'],
      },
      {
        scenario: 'uncaught-status',
        description:
          'fails the captures of a test and a suite with an uncaught error',
        exitCode: 1,
        events: insideTest(
          [
            '✔ capture of the test fails [success]',
            '✔ capture of the suite fails [success]',
          ],
          'fail'
        ),
      },
      {
        scenario: 'suite-ends-first',
        description:
          'fails a captured test with an uncaught error when the suite around it ends first',
        exitCode: 1,
        events: [
          '◌ enclosing suite',
          '● enclosing suite [success]',
          '◌ captured test',
          '● captured test [fail]',
        ],
      },
      {
        scenario: 'suite-starts-later',
        description:
          'fails a captured test with a failed suite when the suite around it starts later',
        exitCode: 1,
        events: [
          '◌ enclosing suite',
          '◌ captured test',
          ...failedSuite,
          '● captured test [fail]',
          '● enclosing suite [fail]',
        ],
      },
      {
        scenario: 'retry-discard',
        description: 'does not repeat an attempt that discards a failure',
        exitCode: 0,
        events: insideTest(['↻ Retry 1/2'], 'success'),
      },
      {
        scenario: 'retry-recover',
        description: 'passes when a new attempt recovers a reported failure',
        exitCode: 0,
        events: insideTest(recoveredRetry, 'success'),
      },
      {
        scenario: 'retry-exhaust',
        description: 'fails when no attempt recovers a reported failure',
        exitCode: 1,
        events: insideTest(['↻ Retry 1/1', ...failedSuite], 'fail'),
      },
      {
        scenario: 'retry-direct-suite',
        description:
          'keeps the failure of a direct suite when a retry recovers a reported one',
        exitCode: 1,
        events: insideTest(
          [
            '↻ Retry 1/2',
            ...failedSuite,
            ...failedSuite,
            '↻ Retry 2/2',
            '✔ Retry succeeded [success]',
          ],
          'fail'
        ),
      },
      {
        scenario: 'retry-suite',
        description:
          'fails the suite of an attempt that reports a failure and passes the next one',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          '◌ enclosing suite',
          '◌ enclosing test',
          '◌ captured test',
          '✘ failed assertion [fail]',
          '● captured test [fail]',
          '● enclosing test [success]',
          '● enclosing suite [fail]',
          '↻ Retry 2/2',
          ...insideTest([], 'success'),
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'after-failure-discard',
        description: 'keeps an earlier failure when a capture is discarded',
        exitCode: 1,
        events: insideTest(failedSuite, 'fail'),
      },
      {
        scenario: 'after-failure-retry',
        description: 'keeps an earlier failure when a retry recovers',
        exitCode: 1,
        events: insideTest([...failedSuite, ...recoveredRetry], 'fail'),
      },
      {
        scenario: 'after-failure-report',
        description: 'does not blame a captured test for an earlier failure',
        exitCode: 1,
        events: insideTest(
          [...failedSuite, '◌ captured test', '● captured test [success]'],
          'fail'
        ),
      },
      {
        scenario: 'after-failure-uncaught',
        description:
          'fails a captured test with an uncaught error after an earlier failure',
        exitCode: 1,
        events: insideTest(
          [...failedSuite, '◌ captured test', '● captured test [fail]'],
          'fail'
        ),
      },
      {
        scenario: 'after-failure-rejection',
        description:
          'fails a captured test with an unhandled rejection after an earlier failure',
        exitCode: 1,
        events: insideTest(
          [...failedSuite, '◌ captured test', '● captured test [fail]'],
          'fail'
        ),
      },
      {
        scenario: 'outliving-suite',
        description: 'fails with a suite that outlives its capture',
        exitCode: 1,
        events: insideTest(failedSuite, 'fail'),
      },
      {
        scenario: 'outliving-suite-discard',
        description:
          'leaves no trace of a suite that outlives its capture inside a discarded one',
        exitCode: 0,
        events: insideTest([], 'success'),
      },
      {
        scenario: 'outliving-suite-tests',
        description: 'fails the tests of a suite that outlives its capture',
        exitCode: 1,
        events: [
          '◌ suite',
          '◌ late test',
          ...failedSuite,
          '● late test [fail]',
          '◌ late captured test',
          ...failedSuite,
          '● late captured test [fail]',
          '● suite [fail]',
        ],
      },
      {
        scenario: 'outliving-suite-retry',
        description:
          'passes when a retry recovers in a suite that outlives its capture',
        exitCode: 0,
        events: [
          '◌ suite',
          '◌ late test',
          ...recoveredRetry,
          '● late test [success]',
          '● suite [success]',
        ],
      },
      {
        scenario: 'outliving-suite-retry-exhaust',
        description:
          'fails when no retry recovers in a suite that outlives its capture',
        exitCode: 1,
        events: [
          '◌ suite',
          '◌ late test',
          '↻ Retry 1/1',
          ...failedSuite,
          '● late test [fail]',
          '● suite [fail]',
        ],
      },
      {
        scenario: 'outliving-test',
        description:
          'fails a test that outlives its capture with an uncaught error',
        exitCode: 1,
        events: [
          '◌ suite',
          '◌ late test',
          '● late test [fail]',
          '● suite [fail]',
        ],
      },
      {
        scenario: 'outliving-test-suite',
        description:
          'fails a test that outlives its capture with a failed suite',
        exitCode: 1,
        events: [
          '◌ enclosing suite',
          '◌ late test',
          ...failedSuite,
          '● late test [fail]',
          '● enclosing suite [fail]',
        ],
      },
      {
        scenario: 'outliving-suite-report',
        description:
          'does not blame the test that reports a capture for a suite that outlives it',
        exitCode: 1,
        events: [
          '◌ enclosing suite',
          '◌ enclosing test',
          '✘ failed assertion [fail]',
          '● suite [fail]',
          '● enclosing test [fail]',
          '◌ reporting test',
          '◌ suite',
          '● reporting test [success]',
          '● enclosing suite [fail]',
        ],
      },
    ]) {
      await it(`${description} with ${isolation} isolation`, async () => {
        const result = await runCaptureFixture('around-captures', isolation, {
          CAPTURE_SCENARIO: scenario,
        });

        assert.strictEqual(result.exitCode, exitCode, 'Exit code');
        assert.deepStrictEqual(
          result.events.map((event) => event.trim()),
          events,
          'Events'
        );
      });
    }
  }
});

import { runFixture } from '../__utils__/run-fixture.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';

const failedTest = ['◌ test', '✘ failed assertion [fail]', '● test [success]'];

const flakyTest = ['◌ test', '✘ flaky assertion [fail]', '● test [success]'];

const erroredTest = ['◌ test', '● test [success]'];

const connectingTest = ['◌ connects', '● connects [success]'];

const recoveredTest = [
  '◌ test',
  '✔ flaky assertion [success]',
  '● test [success]',
  '✔ Retry succeeded [success]',
];

const recoveredInnerRetry = [
  '↻ Retry 1/3',
  '↻ Retry 1/2',
  ...flakyTest,
  '↻ Retry 2/2',
  ...recoveredTest,
];

const matchScenario = async (
  env: Record<string, string>,
  options: string,
  exitCode: number,
  events: string[]
) => {
  const result = await runFixture('retry/retried-failures', options, env);

  assert.strictEqual(result.exitCode, exitCode, 'Exit code');
  assert.deepStrictEqual(
    result.events.map((event) => event.trim()),
    events,
    'Events'
  );
};

for (const isolation of ['process', 'none']) {
  await describe(`Overlapping retries with ${isolation} isolation`, async () => {
    for (const { scenario, description, exitCode, events } of [
      {
        scenario: 'test',
        description: 'repeats only the retry whose test fails',
        exitCode: 1,
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/3',
          ...failedTest,
          '↻ Retry 2/2',
          ...failedTest,
        ],
      },
      {
        scenario: 'suite',
        description: 'repeats only the retry whose suite fails',
        exitCode: 1,
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/3',
          '◌ suite',
          ...failedTest,
          '● suite [success]',
          '↻ Retry 2/2',
          '◌ suite',
          ...failedTest,
          '● suite [success]',
        ],
      },
      {
        scenario: 'recovery',
        description: 'recovers only the retry whose test fails',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/3',
          ...flakyTest,
          '↻ Retry 2/2',
          ...recoveredTest,
        ],
      },
      {
        scenario: 'test-connection',
        description: 'recovers only the retry whose tests share a connection',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          ...connectingTest,
          '↻ Retry 1/3',
          ...flakyTest,
          '↻ Retry 2/2',
          ...connectingTest,
          ...recoveredTest,
        ],
      },
      {
        scenario: 'outside-test-connection',
        description: 'recovers a retry inside a test that opens a connection',
        exitCode: 0,
        events: [
          '↻ Retry 1/3',
          '◌ test',
          '↻ Retry 1/2',
          '✘ flaky assertion [fail]',
          '↻ Retry 2/2',
          '✔ flaky assertion [success]',
          '✔ Retry succeeded [success]',
          '● test [success]',
        ],
      },
      {
        scenario: 'after-another',
        description: 'repeats a retry whose test fails after another one ends',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '↻ Retry 1/2',
          ...failedTest,
          '↻ Retry 2/2',
          ...failedTest,
        ],
      },
      {
        scenario: 'late-test',
        description: 'repeats no retry for a test that outlives its own',
        exitCode: 1,
        events: [
          '↻ Retry 1/2',
          '◌ test',
          '↻ Retry 1/3',
          '✘ failed assertion [fail]',
          '● test [fail]',
        ],
      },
      {
        scenario: 'earlier-test',
        description: 'repeats without recovering a test that began before it',
        exitCode: 1,
        events: [
          '◌ test',
          '↻ Retry 1/3',
          '✘ failed assertion [fail]',
          '● test [fail]',
          '↻ Retry 2/3',
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'outside-test',
        description: 'repeats no retry for a test outside it',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '◌ test',
          '✘ failed assertion [fail]',
          '● test [fail]',
        ],
      },
      {
        scenario: 'outside-caught-test',
        description: 'fails with an assertion that a test outside it catches',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '◌ test',
          '✘ failed assertion [fail]',
          '● test [success]',
        ],
      },
      {
        scenario: 'outside-suite',
        description: 'repeats no retry for a suite outside it',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '◌ suite',
          '✘ failed assertion [fail]',
          '● suite [fail]',
        ],
      },
      {
        scenario: 'outside-uncaught-suite',
        description: 'repeats no retry for an uncaught assertion outside it',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '◌ suite',
          '◌ test',
          '✘ failed assertion [fail]',
          '● test [fail]',
          '● suite [fail]',
        ],
      },
      {
        scenario: 'outside-report',
        description: 'repeats no retry for a capture reported outside it',
        exitCode: 1,
        events: ['↻ Retry 1/3', '✘ failed assertion [fail]'],
      },
    ]) {
      await it(description, () =>
        matchScenario(
          { RETRY_SCENARIO: scenario },
          `--isolation=${isolation}`,
          exitCode,
          events
        )
      );
    }
  });
}

await describe('Overlapping retries with --only', async () => {
  for (const { scenario, description, events } of [
    {
      scenario: 'outside-only-test',
      description: 'repeats no retry for a test outside it',
      events: [
        '↻ Retry 1/3',
        '◌ test',
        '✘ failed assertion [fail]',
        '● test [fail]',
      ],
    },
    {
      scenario: 'outside-only-suite',
      description: 'repeats no retry for a suite outside it',
      events: [
        '↻ Retry 1/3',
        '◌ suite',
        '✘ failed assertion [fail]',
        '● suite [fail]',
      ],
    },
  ]) {
    await it(description, () =>
      matchScenario({ RETRY_SCENARIO: scenario }, '--only', 1, events)
    );
  }
});

for (const error of ['exception', 'rejection']) {
  await describe(`Retries with an uncaught ${error}`, async () => {
    for (const { scenario, description, events } of [
      {
        scenario: 'uncaught',
        description: 'repeats the retry whose test leaves it',
        events: ['↻ Retry 1/2', ...erroredTest, '↻ Retry 2/2', ...erroredTest],
      },
      {
        scenario: 'overlapping-uncaught',
        description: 'repeats only the retry whose test leaves it',
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/3',
          ...erroredTest,
          '↻ Retry 2/2',
          ...erroredTest,
        ],
      },
      {
        scenario: 'earlier-uncaught',
        description: 'repeats only the retry whose test began first',
        events: [
          '↻ Retry 1/2',
          '◌ test',
          '↻ Retry 1/3',
          '● test [success]',
          '↻ Retry 2/2',
          ...erroredTest,
        ],
      },
      {
        scenario: 'outside-uncaught',
        description: 'repeats no retry when a test outside it leaves it',
        events: ['↻ Retry 1/3', '◌ test', '● test [fail]'],
      },
      {
        scenario: 'nested-uncaught',
        description: 'repeats a retry inside the test that hears it',
        events: [
          '◌ test',
          '↻ Retry 1/2',
          '↻ Retry 2/2',
          '✔ Retry succeeded [success]',
          '● test [success]',
        ],
      },
    ]) {
      await it(description, () =>
        matchScenario(
          { RETRY_SCENARIO: scenario, RETRY_ERROR: error },
          '--isolation=process',
          1,
          events
        )
      );
    }
  });
}

await describe('Failures that a retry owns', async () => {
  for (const { scenario, description, exitCode, events } of [
    {
      scenario: 'nested-late-test',
      description: 'repeats the outer retry when a test outlives the inner one',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        ...flakyTest,
        '↻ Retry 2/3',
        '↻ Retry 1/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'earlier-attempt',
      description: 'repeats a retry whose earlier attempt is still failing',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '◌ test',
        '✘ failed assertion [fail]',
        '↻ Retry 2/3',
        '✘ failed assertion [fail]',
        '● test [success]',
        '↻ Retry 3/3',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'caught-assertion',
      description: 'recovers an assertion that the code catches',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '✘ flaky assertion [fail]',
        '↻ Retry 1/2',
        '↻ Retry 2/3',
        '✔ flaky assertion [success]',
        '↻ Retry 1/2',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'caught-after-retry',
      description: 'does not own an assertion that fails after it ends',
      exitCode: 1,
      events: ['↻ Retry 1/2', '✘ failed assertion [fail]'],
    },
    {
      scenario: 'outside-callback',
      description: 'recovers an assertion in a callback called from outside',
      exitCode: 0,
      events: recoveredInnerRetry,
    },
    {
      scenario: 'outer-connection',
      description: 'recovers an assertion in a callback of the outer retry',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        '✘ flaky assertion [fail]',
        '↻ Retry 2/2',
        '✔ flaky assertion [success]',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outer-test-connection',
      description: 'recovers an assertion in a callback of an outer retry test',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        ...connectingTest,
        '↻ Retry 1/2',
        '✘ flaky assertion [fail]',
        '↻ Retry 2/2',
        '✔ flaky assertion [success]',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'reused-connection',
      description: 'recovers an assertion in a callback of an earlier retry',
      exitCode: 0,
      events: ['↻ Retry 1/2', ...recoveredInnerRetry],
    },
    {
      scenario: 'reused-test-connection',
      description:
        'recovers an assertion in a callback of an earlier retry test',
      exitCode: 0,
      events: ['↻ Retry 1/2', ...connectingTest, ...recoveredInnerRetry],
    },
    {
      scenario: 'caught-in-callback',
      description: 'recovers an assertion that a callback from outside catches',
      exitCode: 0,
      events: recoveredInnerRetry,
    },
    {
      scenario: 'caught-before-inner',
      description: 'keeps a caught assertion from the retry that runs after it',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        '✘ flaky assertion [fail]',
        '↻ Retry 1/1',
        '↻ Retry 2/2',
        '✔ flaky assertion [success]',
        '↻ Retry 1/1',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'report-in-callback',
      description: 'does not own a capture reported in a callback from outside',
      exitCode: 1,
      events: ['↻ Retry 1/3', '↻ Retry 1/2', '✘ flaky assertion [fail]'],
    },
    {
      scenario: 'test-in-callback',
      description: 'does not own a test that starts in a callback from outside',
      exitCode: 1,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        '◌ test',
        '✘ flaky assertion [fail]',
        '● test [fail]',
      ],
    },
    {
      scenario: 'bound-callback',
      description: 'recovers a test that starts in a bound callback',
      exitCode: 0,
      events: recoveredInnerRetry,
    },
  ]) {
    await it(description, () =>
      matchScenario(
        { RETRY_SCENARIO: scenario },
        '--isolation=process',
        exitCode,
        events
      )
    );
  }
});

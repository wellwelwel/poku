import { ext, inspectPoku, stripAnsi } from '../__utils__/capture-cli.test.js';
import { runFixture } from '../__utils__/run-fixture.test.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { getRuntime } from '../../src/parsers/get-runtime.js';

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

const flakyOrphanTest = ['◌ test', '✘ flaky assertion [fail]', '● test [fail]'];

const recoveredInnerRetry = [
  '↻ Retry 1/3',
  '↻ Retry 1/2',
  ...flakyTest,
  '↻ Retry 2/2',
  ...recoveredTest,
];

const recoveredOrphanTest = [
  '↻ Retry 1/3',
  '↻ Retry 1/2',
  ...flakyOrphanTest,
  '↻ Retry 2/2',
  ...recoveredTest,
];

const failedSuite = ['◌ suite', '✘ failed assertion [fail]', '● suite [fail]'];

const flakySuite = ['◌ suite', '✘ flaky assertion [fail]', '● suite [fail]'];

const passedSuite = [
  '◌ suite',
  '✔ flaky assertion [success]',
  '● suite [success]',
];

const recoveredOrphanSuite = [
  '↻ Retry 1/3',
  '↻ Retry 1/2',
  '◌ suite',
  ...flakyOrphanTest,
  '● suite [fail]',
  '↻ Retry 2/2',
  '◌ suite',
  '◌ test',
  '✔ flaky assertion [success]',
  '● test [success]',
  '● suite [success]',
  '✔ Retry succeeded [success]',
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
        scenario: 'outside-test',
        description: 'repeats without recovering a test outside it',
        exitCode: 1,
        events: [
          '↻ Retry 1/3',
          '◌ test',
          '✘ failed assertion [fail]',
          '● test [fail]',
          '↻ Retry 2/3',
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'unfinished-retry',
        description: 'fails with a test outside a retry that never ends',
        exitCode: 1,
        events: [
          '↻ Retry 1/2',
          '◌ test',
          '✘ failed assertion [fail]',
          '● test [fail]',
        ],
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

for (const isolation of ['process', 'none']) {
  await describe(`Suites and retries inside a retry with ${isolation} isolation`, async () => {
    for (const { scenario, description, exitCode, events } of [
      {
        scenario: 'flaky-suite',
        description: 'recovers a suite that fails',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          ...flakySuite,
          '↻ Retry 2/2',
          ...passedSuite,
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'flaky-nested-suite',
        description: 'recovers a suite around the one that fails',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          '◌ outer suite',
          ...flakySuite,
          '● outer suite [fail]',
          '↻ Retry 2/2',
          '◌ outer suite',
          ...passedSuite,
          '● outer suite [success]',
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'flaky-suite-in-callback',
        description:
          'does not own a suite that fails in a callback from outside',
        exitCode: 1,
        events: [
          '◌ enclosing suite',
          '◌ enclosing test',
          '↻ Retry 1/3',
          '↻ Retry 1/2',
          ...flakySuite,
          '↻ Retry 2/2',
          ...passedSuite,
          '✔ Retry succeeded [success]',
          '● enclosing test [fail]',
          '● enclosing suite [fail]',
        ],
      },
      {
        scenario: 'failing-suite',
        description: 'fails with a suite that fails in every attempt',
        exitCode: 1,
        events: ['↻ Retry 1/2', ...failedSuite, '↻ Retry 2/2', ...failedSuite],
      },
      {
        scenario: 'exhausted-retry',
        description: 'repeats the retry around one that runs out of attempts',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/2',
          ...flakyTest,
          '↻ Retry 2/2',
          ...flakyTest,
          '↻ Retry 2/2',
          '↻ Retry 1/2',
          ...recoveredTest,
        ],
      },
      {
        scenario: 'exhausted-retry-in-suite',
        description: 'fails the suite around a retry that runs out of attempts',
        exitCode: 0,
        events: [
          '↻ Retry 1/2',
          '◌ suite',
          '↻ Retry 1/1',
          ...flakyTest,
          '● suite [fail]',
          '↻ Retry 2/2',
          '◌ suite',
          '↻ Retry 1/1',
          '◌ test',
          '✔ flaky assertion [success]',
          '● test [success]',
          '● suite [success]',
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'exhausted-retry-in-test',
        description: 'passes the test around a suite that it recovers',
        exitCode: 0,
        events: [
          '◌ enclosing suite',
          '◌ enclosing test',
          '↻ Retry 1/2',
          '↻ Retry 1/1',
          ...flakySuite,
          '↻ Retry 2/2',
          '↻ Retry 1/1',
          ...passedSuite,
          '✔ Retry succeeded [success]',
          '● enclosing test [success]',
          '● enclosing suite [success]',
        ],
      },
      {
        scenario: 'exhausted-retries',
        description: 'fails when every retry runs out of attempts',
        exitCode: 1,
        events: [
          '↻ Retry 1/2',
          '↻ Retry 1/1',
          ...failedTest,
          '↻ Retry 2/2',
          '↻ Retry 1/1',
          ...failedTest,
        ],
      },
      {
        scenario: 'unfinished-recovery',
        description: 'fails with a suite whose next attempt never ends',
        exitCode: 1,
        events: ['↻ Retry 1/2', ...failedSuite, '↻ Retry 2/2'],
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

await describe('A file that exits before its retry recovers a suite', async () => {
  for (const { isolation, chosenCode, exitCode, description } of [
    {
      isolation: 'process',
      chosenCode: '0',
      exitCode: 1,
      description: 'fails with a success code and process isolation',
    },
    {
      isolation: 'none',
      chosenCode: '0',
      exitCode: 1,
      description: 'fails with a success code and no isolation',
    },
    {
      isolation: 'none',
      chosenCode: '3',
      exitCode: 3,
      description: 'keeps its failure code',
    },
  ]) {
    await it(description, async () => {
      const result = await runFixture(
        'retry/retried-failures',
        `--isolation=${isolation}`,
        { RETRY_SCENARIO: 'exiting-attempt', RETRY_EXIT_CODE: chosenCode }
      );

      assert.strictEqual(result.exitCode, exitCode, 'Exit code');
    });
  }
});

await describe('Failures outside a running retry', async () => {
  for (const { scenario, description, events } of [
    {
      scenario: 'earlier-test',
      description: 'repeats without recovering a test that began before it',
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
      scenario: 'outside-caught-test',
      description: 'fails with an assertion that a test outside it catches',
      events: [
        '↻ Retry 1/3',
        '◌ test',
        '✘ failed assertion [fail]',
        '● test [success]',
        '↻ Retry 2/3',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-identical-tests',
      description: 'does not recover a test through an identical one',
      events: [
        '↻ Retry 1/3',
        ...flakyOrphanTest,
        '◌ test',
        '✔ flaky assertion [success]',
        '● test [success]',
        '↻ Retry 2/3',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-shared-test',
      description: 'does not recover a test through an identical one in it',
      events: [
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '↻ Retry 2/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'outside-next-retry',
      description: 'does not recover a test through an identical one beside',
      events: [
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '↻ Retry 1/2',
        '◌ test',
        '✔ flaky assertion [success]',
        '● test [success]',
        '↻ Retry 2/2',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-ended-retry',
      description: 'does not recover a test because another retry ends',
      events: [
        '↻ Retry 1/2',
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '◌ test',
        '✔ flaky assertion [success]',
        '● test [success]',
        '↻ Retry 2/2',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-same-title',
      description: 'does not recover a test through one with its title',
      events: [
        '↻ Retry 1/2',
        '◌ test',
        '✘ failed assertion [fail]',
        '● test [fail]',
        '↻ Retry 2/2',
        '◌ test',
        '● test [success]',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'unfinished-rerun',
      description: 'does not recover a test that never ends when it repeats',
      events: [
        '↻ Retry 1/2',
        '◌ test',
        '✘ failed assertion [fail]',
        '● test [fail]',
        '↻ Retry 2/2',
        '◌ test',
      ],
    },
    {
      scenario: 'outside-suite',
      description: 'repeats without recovering a suite outside it',
      events: [
        '↻ Retry 1/3',
        '◌ suite',
        '✘ failed assertion [fail]',
        '● suite [fail]',
        '↻ Retry 2/3',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-uncaught-suite',
      description: 'repeats without recovering an uncaught assertion',
      events: [
        '↻ Retry 1/3',
        '◌ suite',
        '◌ test',
        '✘ failed assertion [fail]',
        '● test [fail]',
        '● suite [fail]',
        '↻ Retry 2/3',
        '✔ Retry succeeded [success]',
      ],
    },
    {
      scenario: 'outside-report',
      description: 'repeats no retry for a capture reported outside it',
      events: ['↻ Retry 1/3', '✘ failed assertion [fail]'],
    },
  ]) {
    await it(description, () =>
      matchScenario(
        { RETRY_SCENARIO: scenario },
        '--isolation=process',
        1,
        events
      )
    );
  }
});

await describe('A retry that outlives its file', async () => {
  await it('fails only the next file whose test fails', async () => {
    const { exitCode, stdout } = await inspectPoku(
      `unfinished-retry.test.${ext} failed-test.test.${ext} --isolation=none`,
      { cwd: 'test/__fixtures__/e2e/retry' }
    );
    const output = stripAnsi(stdout);

    assert.strictEqual(exitCode, 1, 'Exit code');
    assert.match(output, /PASS › 1/, 'Passed files');
    assert.match(output, /1\) failed-test\.test/, 'Failed file');
  });

  await it('lets the next file recover', async () => {
    const { exitCode, stdout } = await inspectPoku(
      `late-retry.test.${ext} recovered-test.test.${ext} --isolation=none`,
      { cwd: 'test/__fixtures__/e2e/retry' }
    );

    assert.strictEqual(exitCode, 0, 'Exit code');
    assert.match(stripAnsi(stdout), /PASS › 2/, 'Passed files');
  });
});

await describe('Retries with --only', async () => {
  for (const { scenario, description, events } of [
    {
      scenario: 'only-test-in-callback',
      description: 'recovers a test that starts in a callback from outside',
      events: recoveredOrphanTest,
    },
    {
      scenario: 'only-suite-in-callback',
      description: 'recovers a suite that starts in a callback from outside',
      events: recoveredOrphanSuite,
    },
  ]) {
    await it(description, () =>
      matchScenario({ RETRY_SCENARIO: scenario }, '--only', 0, events)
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
        description: 'repeats without recovering a test outside it',
        events: [
          '↻ Retry 1/3',
          '◌ test',
          '● test [fail]',
          '↻ Retry 2/3',
          '✔ Retry succeeded [success]',
        ],
      },
      {
        scenario: 'uncaught-in-callback',
        description: 'repeats a test that starts in a callback from outside',
        events: [
          '↻ Retry 1/3',
          '↻ Retry 1/2',
          '◌ test',
          '● test [fail]',
          '↻ Retry 2/2',
          ...erroredTest,
          '✔ Retry succeeded [success]',
        ],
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

await describe('An uncaught error beside a running test', async () => {
  const error = getRuntime() === 'deno' ? 'rejection' : 'exception';

  for (const { scenario, description, events } of [
    {
      scenario: 'uncaught-beside-test',
      description: 'repeats only the retry whose test leaves it',
      events: [
        '↻ Retry 1/2',
        '◌ test',
        '↻ Retry 1/3',
        '◌ another test',
        '● test [success]',
        '↻ Retry 2/2',
        ...erroredTest,
        '✔ Retry succeeded [success]',
        '● another test [success]',
      ],
    },
    {
      scenario: 'uncaught-beside-outside-test',
      description: 'repeats only the retry that leaves it outside its tests',
      events: [
        '↻ Retry 1/3',
        ...erroredTest,
        '↻ Retry 2/3',
        '✔ Retry succeeded [success]',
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
      description: 'recovers a test that starts in a callback from outside',
      exitCode: 0,
      events: recoveredOrphanTest,
    },
    {
      scenario: 'suite-in-callback',
      description: 'recovers a suite that starts in a callback from outside',
      exitCode: 0,
      events: recoveredOrphanSuite,
    },
    {
      scenario: 'test-in-callback-inside-suite',
      description: 'passes the suite around a test that it recovers',
      exitCode: 0,
      events: ['◌ suite', ...recoveredOrphanTest, '● suite [success]'],
    },
    {
      scenario: 'test-in-callback-beside-suite',
      description: 'recovers a test while a healthy suite ends beside it',
      exitCode: 0,
      events: [
        '↻ Retry 1/2',
        '◌ suite',
        ...flakyOrphanTest,
        '● suite [success]',
        '↻ Retry 2/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'test-in-callback-beside-retry',
      description: 'recovers a test after another retry begins beside it',
      exitCode: 0,
      events: [
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '↻ Retry 1/2',
        '↻ Retry 2/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'test-in-reused-callback',
      description: 'recovers a test in a callback of a retry that ended',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '↻ Retry 2/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'late-test-in-callback',
      description: 'recovers a test in a callback that outlives the inner one',
      exitCode: 0,
      events: [
        '↻ Retry 1/3',
        '↻ Retry 1/2',
        ...flakyOrphanTest,
        '↻ Retry 2/3',
        '↻ Retry 1/2',
        ...recoveredTest,
      ],
    },
    {
      scenario: 'bound-callback',
      description: 'recovers a test in a bound callback beside another retry',
      exitCode: 0,
      events: [
        '↻ Retry 1/2',
        '↻ Retry 1/3',
        ...flakyTest,
        '↻ Retry 2/2',
        ...recoveredTest,
      ],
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

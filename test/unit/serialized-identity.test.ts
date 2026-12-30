import { AssertionError, strict as nodeAssert } from 'node:assert';
import { assert } from '../../src/modules/essentials/assert.js';
import { strict } from '../../src/modules/essentials/strict.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import {
  captureAssertions,
  registerSerializer,
} from '../../src/modules/plugins.js';

class Box {
  constructor(readonly value: string) {}
}

await describe('Serialized identity assertions', async () => {
  const box = new Box('private-box-7e93');
  const other = { value: 'public' };

  await it('keeps native comparisons for primitives and unmatched objects', async () => {
    const dispose = registerSerializer({
      name: 'test.unmatched',
      test: (value) => {
        nodeAssert.strictEqual(typeof value, 'object');
        return value instanceof Box;
      },
      serialize: () => 'Box(hidden)',
    });

    try {
      const passed = await captureAssertions(() => {
        assert.strictEqual(Number.NaN, Number.NaN);
        strict.notEqual(-0, 0);
        assert.equal('1', 1);
      });
      nodeAssert.strictEqual(passed.status, 'passed');

      const failed = await captureAssertions(() => strict.equal(other, null));
      nodeAssert.ok(failed.status === 'failed');
      nodeAssert.ok(failed.error instanceof AssertionError);
      nodeAssert.match(failed.error.message, /public/);
    } finally {
      dispose();
    }
  });

  for (const [name, check, operator] of [
    ['assert.strictEqual', assert.strictEqual, 'strictEqual'],
    ['strict.equal', strict.equal, 'strictEqual'],
    ['assert.notStrictEqual', assert.notStrictEqual, 'notStrictEqual'],
    ['strict.notEqual', strict.notEqual, 'notStrictEqual'],
  ] as const) {
    await it(`${name} protects matching operands only on failure`, async () => {
      const equal = operator === 'strictEqual';
      let calls = 0;
      const dispose = registerSerializer({
        name: 'test.identity',
        test: (value) => {
          calls++;
          return value instanceof Box;
        },
        serialize: () => 'Box(hidden)',
      });

      try {
        const pass = await captureAssertions(() =>
          check(box, equal ? box : other)
        );
        nodeAssert.strictEqual(pass.status, 'passed');
        nodeAssert.strictEqual(calls, 0);

        const failures = equal
          ? [
              [box, other],
              [other, box],
              [box, null],
              [null, box],
            ]
          : [[box, box]];
        for (const [actual, expected] of failures) {
          calls = 0;
          const result = await captureAssertions(() => check(actual, expected));
          nodeAssert.ok(result.status === 'failed');
          nodeAssert.ok(calls > 0);
          const { error } = result;
          nodeAssert.ok(error instanceof AssertionError);
          nodeAssert.strictEqual(error.actual, actual);
          nodeAssert.strictEqual(error.expected, expected);
          nodeAssert.strictEqual(error.code, 'ERR_ASSERTION');
          nodeAssert.strictEqual(error.operator, operator);
          nodeAssert.strictEqual(error.generatedMessage, true);
          nodeAssert.doesNotMatch(error.message, /private-box-7e93/);
        }
      } finally {
        dispose();
      }

      const native = await captureAssertions(() =>
        check(box, equal ? other : box)
      );
      nodeAssert.ok(native.status === 'failed');
      nodeAssert.ok(native.error instanceof AssertionError);
      nodeAssert.match(native.error.message, /private-box-7e93/);
    });
  }
});

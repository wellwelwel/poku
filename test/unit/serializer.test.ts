import { assert } from '../../src/modules/essentials/assert.js';
import { test } from '../../src/modules/helpers/test.js';
import { serialize } from '../../src/parsers/output.js';

test('Serializer', () => {
  assert.strictEqual(serialize(undefined), 'undefined', 'undefined');
  assert.strictEqual(serialize(null), 'null', 'null');
  assert.strictEqual(serialize(true), 'true', 'true');
  assert.strictEqual(serialize(false), 'false', 'false');
  assert.strictEqual(serialize(123), '123', 'number');
  assert.strictEqual(serialize(Number.NaN), 'NaN', 'NaN');
  assert.strictEqual(
    serialize(Number.POSITIVE_INFINITY),
    'Infinity',
    'Infinity'
  );
  assert.strictEqual(serialize(123n), '123n', 'bigint');
  assert.strictEqual(serialize('hello'), '"hello"', 'string');
  assert.strictEqual(
    serialize('quotes "inside"'),
    '"quotes \\"inside\\""',
    'string with escapes'
  );
  assert.strictEqual(serialize(Symbol.for('id')), 'Symbol(id)', 'symbol');
  assert.strictEqual(serialize(/foo/gi), '/foo/gi', 'RegExp');
  assert.strictEqual(
    serialize(new Date('2024-01-02T03:04:05.000Z')),
    '2024-01-02T03:04:05.000Z',
    'Date'
  );

  const namedFn = function namedFunction() {};
  assert.strictEqual(
    serialize(namedFn),
    '[Function namedFunction]',
    'named function'
  );

  const anonymousFn = (() => () => {})();
  assert.strictEqual(
    serialize(anonymousFn),
    '[Function]',
    'anonymous function'
  );

  assert.strictEqual(serialize([]), '[]', 'empty array');
  assert.strictEqual(serialize({}), '{}', 'empty object');
  assert.strictEqual(serialize(new Set()), 'Set {}', 'empty Set');
  assert.strictEqual(serialize(new Map()), 'Map {}', 'empty Map');

  assert.strictEqual(serialize([1, 2, 3]), '[\n  1,\n  2,\n  3\n]', 'array');
  assert.strictEqual(
    serialize({ a: 1, b: 2 }),
    '{\n  "a": 1,\n  "b": 2\n}',
    'object'
  );

  assert.strictEqual(
    serialize({ b: 2, a: 1 }),
    serialize({ a: 1, b: 2 }),
    'object keys are sorted (determinism)'
  );

  assert.strictEqual(
    serialize(new Set([1, 2, 3])),
    'Set {\n  1,\n  2,\n  3\n}',
    'Set keeps insertion order (multiline)'
  );

  assert.strictEqual(
    serialize(
      new Map([
        ['a', 1],
        ['b', 2],
      ])
    ),
    'Map {\n  "a" => 1,\n  "b" => 2\n}',
    'Map keeps insertion order (multiline)'
  );

  assert.strictEqual(
    serialize({ outer: { inner: [1, { deep: 'value' }] } }),
    '{\n  "outer": {\n    "inner": [\n      1,\n      {\n        "deep": "value"\n      }\n    ]\n  }\n}',
    'nested structures'
  );

  const circular: Record<string, unknown> = { name: 'root' };
  circular.self = circular;
  assert.strictEqual(
    serialize(circular),
    '{\n  "name": "root",\n  "self": [Circular]\n}',
    'circular reference'
  );

  const circularArray: unknown[] = [1, 2];
  circularArray.push(circularArray);
  assert.strictEqual(
    serialize(circularArray),
    '[\n  1,\n  2,\n  [Circular]\n]',
    'circular array'
  );
});

test('Serializer (Error types)', () => {
  assert.strictEqual(
    serialize(new Error('boom')),
    '[Error: boom]',
    'Error basic'
  );
  assert.strictEqual(
    serialize(new TypeError('wrong type')),
    '[TypeError: wrong type]',
    'TypeError'
  );
  assert.strictEqual(
    serialize(new RangeError('out of range')),
    '[RangeError: out of range]',
    'RangeError'
  );

  const withCause = Object.assign(new Error('outer'), {
    cause: new Error('inner'),
  });
  assert.strictEqual(
    serialize(withCause),
    '[Error: outer]',
    'Error with cause (flat, Jest-compatible)'
  );

  const aggregate = new AggregateError(
    [new Error('a'), new Error('b')],
    'multi'
  );
  assert.strictEqual(
    serialize(aggregate),
    '[AggregateError: multi]',
    'AggregateError (flat, Jest-compatible)'
  );
});

test('Serializer (class instances and prototypes)', () => {
  class Foo {
    x = 1;
    y = 'hello';
  }
  assert.strictEqual(
    serialize(new Foo()),
    'Foo {\n  "x": 1,\n  "y": "hello"\n}',
    'class instance with props'
  );

  class Empty {}
  assert.strictEqual(
    serialize(new Empty()),
    'Empty {}',
    'class instance without props'
  );

  const protoLess = Object.create(null);
  protoLess.x = 1;
  assert.strictEqual(
    serialize(protoLess),
    '{\n  "x": 1\n}',
    'Object.create(null) renders as plain object'
  );
});

test('Serializer (typed arrays and binary)', () => {
  assert.strictEqual(
    serialize(new Uint8Array([1, 2, 3])),
    'Uint8Array [\n  1,\n  2,\n  3\n]',
    'Uint8Array'
  );
  assert.strictEqual(
    serialize(new Uint8Array()),
    'Uint8Array []',
    'Uint8Array empty'
  );
  assert.strictEqual(
    serialize(new Float32Array([1.5, 2.5])),
    'Float32Array [\n  1.5,\n  2.5\n]',
    'Float32Array'
  );
  assert.strictEqual(
    serialize(new BigInt64Array([1n, 2n])),
    'BigInt64Array [\n  1n,\n  2n\n]',
    'BigInt64Array'
  );
  assert.strictEqual(
    serialize(new ArrayBuffer(4)),
    'ArrayBuffer { "byteLength": 4 }',
    'ArrayBuffer'
  );
  assert.strictEqual(
    serialize(new DataView(new ArrayBuffer(8), 2)),
    'DataView { "byteLength": 6, "byteOffset": 2 }',
    'DataView'
  );

  if (typeof Buffer !== 'undefined') {
    assert.strictEqual(
      serialize(Buffer.from('Hi')),
      'Buffer [\n  0x48,\n  0x69\n]',
      'Buffer'
    );
    assert.strictEqual(serialize(Buffer.alloc(0)), 'Buffer []', 'Buffer empty');
  }
});

test('Serializer (opaque and URL types)', () => {
  assert.strictEqual(serialize(Promise.resolve(1)), 'Promise {}', 'Promise');
  assert.strictEqual(serialize(new WeakMap()), 'WeakMap {}', 'WeakMap');
  assert.strictEqual(serialize(new WeakSet()), 'WeakSet {}', 'WeakSet');
  assert.strictEqual(
    serialize(new URL('https://example.com/path?x=1')),
    'URL "https://example.com/path?x=1"',
    'URL'
  );
  assert.strictEqual(
    serialize(new URLSearchParams('a=1&b=2')),
    'URLSearchParams { "a" => "1", "b" => "2" }',
    'URLSearchParams'
  );
  assert.strictEqual(
    serialize(new URLSearchParams()),
    'URLSearchParams {}',
    'URLSearchParams empty'
  );

  const generator = (function* gen() {
    yield 1;
  })();
  assert.strictEqual(serialize(generator), 'Generator {}', 'Generator');
});

test('Serializer (toJSON support)', () => {
  class Money {
    constructor(
      private amount: number,
      private currency: string
    ) {}
    toJSON() {
      return `${this.amount} ${this.currency}`;
    }
  }

  assert.strictEqual(
    serialize(new Money(10, 'USD')),
    '"10 USD"',
    'toJSON returning a primitive'
  );

  class UserModel {
    id = 1;
    name = 'Alice';
    password = 'secret';
    toJSON() {
      return { id: this.id, name: this.name };
    }
  }

  assert.strictEqual(
    serialize(new UserModel()),
    '{\n  "id": 1,\n  "name": "Alice"\n}',
    'toJSON returning a sanitized object'
  );

  class Throws {
    value = 1;
    toJSON() {
      throw new Error('broken');
    }
  }

  assert.strictEqual(
    serialize(new Throws()),
    'Throws {\n  "value": 1\n}',
    'falls back to the original object when toJSON throws'
  );
});

test('Serializer (sparse arrays and symbol keys)', () => {
  const sparse: unknown[] = [1];
  sparse[2] = 3;
  assert.strictEqual(
    serialize(sparse),
    '[\n  1,\n  <empty>,\n  3\n]',
    'sparse array uses <empty>'
  );
  assert.strictEqual(
    serialize([1, undefined, 3]),
    '[\n  1,\n  undefined,\n  3\n]',
    'explicit undefined is preserved'
  );

  const symbolOnly = { [Symbol.for('s')]: 1 };
  assert.strictEqual(
    serialize(symbolOnly),
    '{\n  Symbol(s): 1\n}',
    'object with symbol key only'
  );

  const mixed = { a: 1, [Symbol.for('s')]: 2 };
  assert.strictEqual(
    serialize(mixed),
    '{\n  "a": 1,\n  Symbol(s): 2\n}',
    'object with string and symbol keys (string-first ordering)'
  );
});

test('Serializer (multiple symbol keys are sorted deterministically)', () => {
  const unordered = {
    [Symbol.for('c')]: 3,
    [Symbol.for('a')]: 1,
    [Symbol.for('b')]: 2,
  };
  assert.strictEqual(
    serialize(unordered),
    '{\n  Symbol(a): 1,\n  Symbol(b): 2,\n  Symbol(c): 3\n}',
    'multiple symbol keys are sorted alphabetically'
  );

  assert.strictEqual(
    serialize({ [Symbol.for('b')]: 2, [Symbol.for('a')]: 1 }),
    serialize({ [Symbol.for('a')]: 1, [Symbol.for('b')]: 2 }),
    'symbol key order is deterministic regardless of insertion order'
  );
});

test('Serializer (key order does not depend on the language of the machine)', () => {
  assert.strictEqual(
    serialize({ b: 1, a: 2, _id: 3, URL: 4 }),
    '{\n  "URL": 4,\n  "_id": 3,\n  "a": 2,\n  "b": 1\n}',
    'string keys follow their code units'
  );
  assert.strictEqual(
    serialize({ [Symbol.for('a')]: 1, [Symbol.for('B')]: 2 }),
    '{\n  Symbol(B): 2,\n  Symbol(a): 1\n}',
    'symbol keys follow the code units of their descriptions'
  );
});

test('Serializer (negative zero)', () => {
  class Samples extends Float32Array {}
  const withOwnMembers = Object.defineProperties(new Float32Array([-0, 1.5]), {
    [Symbol.toStringTag]: { value: 'Samples' },
    [Symbol.iterator]: { value: () => [99].values() },
    length: { value: 1 },
  });

  assert.strictEqual(serialize(-0), '-0', 'number');
  assert.strictEqual(
    serialize(new Float64Array([-0, 0, 1.5])),
    'Float64Array [\n  -0,\n  0,\n  1.5\n]',
    'typed array'
  );
  assert.strictEqual(
    serialize(new Samples([-0])),
    'Samples [\n  -0\n]',
    'class that extends a typed array'
  );
  assert.strictEqual(
    serialize(withOwnMembers),
    'Float32Array [\n  -0,\n  1.5\n]',
    'typed array with a tag, an iterator, and a length of 1 of its own'
  );
});

test('Serializer (invalid Date)', () => {
  assert.strictEqual(
    serialize({ createdAt: new Date(Number.NaN) }),
    '{\n  "createdAt": Invalid Date\n}',
    'is printed instead of throwing'
  );
});

test('Serializer (Date with members of its own)', () => {
  class Timestamp extends Date {
    toString() {
      return this.toISOString();
    }
  }
  const withOwnGetTime = Object.assign(new Date(0), { getTime: 42 });
  const invalidWithOwnGetTime = Object.assign(new Date(Number.NaN), {
    getTime: 42,
  });
  const withFailingToISOString = Object.create(Date.prototype, {
    toISOString: {
      value: () => {
        throw new Error('not available');
      },
    },
  });

  assert.strictEqual(
    serialize(withOwnGetTime),
    '1970-01-01T00:00:00.000Z',
    'prints what toISOString returns, whatever the other members are'
  );
  assert.strictEqual(
    serialize(new Timestamp(Number.NaN)),
    'Invalid Date',
    'an invalid one is printed even when its toString throws'
  );
  assert.strictEqual(
    serialize(invalidWithOwnGetTime),
    'Invalid Date',
    'an invalid one is printed whatever its getTime is'
  );
  assert.throws(
    () => serialize(withFailingToISOString),
    /not available/,
    'keeps the error of toISOString when the Date is not an invalid one'
  );
});

test('Serializer (toJSON in a row)', () => {
  class Page {
    constructor(
      readonly number: number,
      readonly items: number[]
    ) {}
    toJSON() {
      return new Page(this.number + 1, this.items);
    }
  }

  assert.strictEqual(
    serialize({ toJSON: () => ({ toJSON: () => 'text' }) }),
    '"text"',
    'the result of toJSON can have its own toJSON'
  );
  assert.strictEqual(
    serialize(new Page(0, [1])),
    'Page {\n  "items": [\n    1\n  ],\n  "number": 10\n}',
    'endless toJSON in a row stops after ten calls with every value printed'
  );
});

test('Serializer (error while printing what toJSON returns)', () => {
  const levels = 12;
  let calls = 0;
  let value: unknown = {
    get total() {
      throw new Error('not ready');
    },
  };
  const wrap = (child: unknown) => ({
    child,
    toJSON() {
      calls++;
      return { child };
    },
  });

  for (let level = 0; level < levels; level++) value = wrap(value);

  serialize(value);

  assert.strictEqual(calls, levels, 'calls each nested toJSON only once');
});

test('Serializer (nested objects with a toJSON result that fails)', () => {
  const calls = [0, 0, 0, 0, 0];

  class Category {
    #level: number;
    child?: Category;
    constructor(level: number, child?: Category) {
      this.#level = level;
      this.child = child;
    }
    toJSON() {
      calls[this.#level]++;
      return {
        ...this,
        get total() {
          throw new Error('not ready');
        },
      };
    }
  }

  const value = new Category(
    0,
    new Category(1, new Category(2, new Category(3, new Category(4))))
  );
  const text = serialize(value);

  assert.strictEqual(
    text,
    'Category {\n  "child": Category {\n    "child": Category {\n      "child": Category {\n        "child": Category {\n          "child": undefined\n        }\n      }\n    }\n  }\n}',
    'prints the objects themselves'
  );
  assert.strictEqual(
    Math.max(...calls),
    10,
    'stops calling the toJSON of the same object after ten calls'
  );
});

test('Serializer (object whose toJSON result fails only the first time)', () => {
  class Order {
    #name: string;
    #price = {
      get total() {
        throw new Error('not ready');
      },
    };
    constructor(name: string) {
      this.#name = name;
    }
    toJSON() {
      return { name: this.#name, price: this.#price };
    }
  }

  const left = new Order('left');
  const right = new Order('right');

  assert.notStrictEqual(
    serialize([left, left]),
    serialize([right, right]),
    'prints which object it is the second time'
  );
});

test('Serializer (toJSON result with nine values that fail)', () => {
  class Report {
    #totals = Array.from({ length: 9 }, () => ({
      get total() {
        throw new Error('not ready');
      },
    }));
    toJSON() {
      return [...this.#totals];
    }
  }

  const report = new Report();

  assert.strictEqual(
    serialize(Array.from({ length: 10 }, () => report)),
    `[\n${'  Report {},\n'.repeat(9)}  [\n${'    [Circular],\n'.repeat(8)}    [Circular]\n  ]\n]`,
    'prints the result the tenth time'
  );
});

test('Serializer (toJSON result that fails ten times in another print)', () => {
  let isReady = false;

  class Report {
    toJSON() {
      if (isReady) return 'ready';
      return {
        get total() {
          throw new Error('not ready');
        },
      };
    }
  }

  const report = new Report();
  const printAgain = {
    toJSON() {
      isReady = true;
      return [serialize(report)];
    },
  };
  const reports = Array.from({ length: 10 }, () => report);

  assert.strictEqual(
    serialize([...reports, printAgain, report]),
    `[\n${'  Report {},\n'.repeat(10)}  [\n    "\\"ready\\""\n  ],\n  Report {}\n]`,
    'a print inside another one counts on its own'
  );
  assert.strictEqual(
    serialize(report),
    '"ready"',
    'the next print starts counting again'
  );
});

test('Serializer (toJSON that throws what is not an error)', () => {
  const { proxy: revoked, revoke } = Proxy.revocable({}, {});
  const cases: [name: string, thrown: unknown][] = [
    ['undefined', undefined],
    ['a revoked proxy', revoked],
  ];

  revoke();

  for (const [name, thrown] of cases)
    assert.strictEqual(
      serialize({
        id: 1,
        toJSON() {
          throw thrown;
        },
      }),
      '{\n  "id": 1,\n  "toJSON": [Function toJSON]\n}',
      `falls back to the original object when toJSON throws ${name}`
    );
});

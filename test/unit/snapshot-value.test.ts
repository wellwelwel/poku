import { EventEmitter } from 'node:events';
import { runInNewContext } from 'node:vm';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { registerSerializer } from '../../src/modules/plugins.js';
import { serializeSnapshot } from '../../src/parsers/snapshot-value.js';

type Cases = [name: string, value: unknown, text: string][];

class Point {
  x = 1;
  y = 2;
}

class Stack extends Array {}

class Box {
  constructor(readonly content: unknown) {}
}

class Store extends EventEmitter {
  items = 1;
}

class Channel extends EventTarget {
  topic = 'news';
}

const createCircular = () => {
  const circular: Record<string, unknown> = { name: 'root' };

  circular.list = [circular];

  return circular;
};

const createRevoked = () => {
  const { proxy, revoke } = Proxy.revocable({}, {});

  revoke();

  return proxy;
};

const createShared = () => {
  let shared: object = {};

  for (let level = 0; level < 60; level++)
    shared = { left: shared, right: shared };

  return shared;
};

const createEndless = (): object => ({
  get next() {
    return createEndless();
  },
});

const checkCases = (cases: Cases) => {
  for (const [name, value, text] of cases)
    assert.strictEqual(serializeSnapshot(value), text, name);
};

describe('Snapshot value: the text that Vitest and Jest store', () => {
  it('prints primitives', () => {
    checkCases([
      ['undefined', undefined, 'undefined'],
      ['null', null, 'null'],
      ['boolean', false, 'false'],
      ['float', 1.5, '1.5'],
      ['large number', 1e21, '1e+21'],
      ['negative zero', -0, '-0'],
      ['not a number', Number.NaN, 'NaN'],
      ['negative infinity', Number.NEGATIVE_INFINITY, '-Infinity'],
      ['bigint', -5n, '-5n'],
      ['symbol', Symbol('id'), 'Symbol(id)'],
      ['symbol without a description', Symbol(), 'Symbol()'],
      ['named function', function named() {}, '[Function]'],
      ['class', Point, '[Function]'],
    ]);
  });

  it('prints strings as they are, with line breaks as LF', () => {
    checkCases([
      ['empty', '', '""'],
      ['double quotes', 'say "hi"', '"say "hi""'],
      ['backslash', 'a\\b', '"a\\b"'],
      ['template syntax', '`${a}`', '"`${a}`"'],
      ['line break', 'a\nb', '"a\nb"'],
      ['CRLF', 'a\r\nb', '"a\nb"'],
      ['CR', 'a\rb', '"a\nb"'],
      ['Unicode', 'é 日本語 😀', '"é 日本語 😀"'],
    ]);
  });

  it('prints arrays and what behaves like them', () => {
    checkCases([
      ['empty array', [], '[]'],
      ['array', [1, 'two', undefined], '[\n  1,\n  "two",\n  undefined,\n]'],
      ['hole', Object.assign([], { 0: 1, 2: 3 }), '[\n  1,\n  ,\n  3,\n]'],
      ['subclass', Stack.from([1]), 'Stack [\n  1,\n]'],
      [
        'arguments',
        runInNewContext('(function () { return arguments; })(1)'),
        'Arguments [\n  1,\n]',
      ],
      [
        'typed array',
        new Uint8Array([1, 255]),
        'Uint8Array [\n  1,\n  255,\n]',
      ],
      [
        'typed array with negative zero',
        new Float32Array([-0]),
        'Float32Array [\n  -0,\n]',
      ],
      [
        'bigint typed array',
        new BigInt64Array([1n]),
        'BigInt64Array {\n  "0": 1n,\n}',
      ],
      [
        'ArrayBuffer',
        new Uint8Array([1, 255]).buffer,
        'ArrayBuffer [\n  1,\n  -1,\n]',
      ],
      [
        'DataView over a part of its buffer',
        new DataView(new Uint8Array([1, 2, 3]).buffer, 1),
        'DataView [\n  2,\n  3,\n]',
      ],
      [
        'Buffer',
        Buffer.from('hi'),
        '{\n  "data": [\n    104,\n    105,\n  ],\n  "type": "Buffer",\n}',
      ],
    ]);
  });

  it('prints objects', () => {
    checkCases([
      ['empty object', {}, '{}'],
      ['without a prototype', Object.create(null), '{}'],
      ['class instance', new Point(), 'Point {\n  "x": 1,\n  "y": 2,\n}'],
      ['anonymous class', new (class {})(), '{}'],
      ['boxed string', new String('a'), 'String {\n  "0": "a",\n}'],
      ['key with quotes', { 'a"b': 1 }, '{\n  "a"b": 1,\n}'],
      [
        'nested objects',
        { a: { b: [{}] } },
        '{\n  "a": {\n    "b": [\n      {},\n    ],\n  },\n}',
      ],
      [
        'property that is not enumerable',
        Object.defineProperty({ a: 1 }, 'hidden', { value: 2 }),
        '{\n  "a": 1,\n}',
      ],
      [
        'symbol that is not enumerable',
        Object.defineProperty({ a: 1 }, Symbol('hidden'), { value: 2 }),
        '{\n  "a": 1,\n}',
      ],
      [
        'own constructor property',
        { constructor: 'text' },
        '{\n  "constructor": "text",\n}',
      ],
    ]);
  });

  it('prints maps and sets in their own order', () => {
    checkCases([
      ['empty Map', new Map(), 'Map {}'],
      ['empty Set', new Set(), 'Set {}'],
      ['Set', new Set([2, 1]), 'Set {\n  2,\n  1,\n}'],
      [
        'Map',
        new Map<unknown, unknown>([
          ['z', 1],
          [{ a: 1 }, new Set([1])],
        ]),
        'Map {\n  "z" => 1,\n  {\n    "a": 1,\n  } => Set {\n    1,\n  },\n}',
      ],
    ]);
  });

  it('prints every entry of a Map with an iterator of its own', () => {
    const steps = [
      { done: false, value: ['a', 1] },
      { done: true, value: undefined },
    ];
    const map = Object.assign(new Map(), {
      entries: () => ({ next: () => steps.shift() }),
    });

    assert.strictEqual(serializeSnapshot(map), 'Map {\n  "a" => 1,\n}');
  });

  it('prints dates, errors, regular expressions, and what has no content', () => {
    checkCases([
      ['Date', new Date(0), '1970-01-01T00:00:00.000Z'],
      ['invalid Date', new Date(Number.NaN), 'Date { NaN }'],
      ['Error', new TypeError('wrong'), '[TypeError: wrong]'],
      ['Error without a message', new Error(), '[Error]'],
      [
        'Error with more properties',
        Object.assign(new Error('a'), { code: 1 }),
        '[Error: a]',
      ],
      [
        'Error with a tag of its own',
        Object.assign(new Error('a'), { [Symbol.toStringTag]: 'Failure' }),
        '[Error: a]',
      ],
      [
        'object tagged as a function',
        { [Symbol.toStringTag]: 'Function' },
        '[Function]',
      ],
      ['RegExp', /^a\/b+$/gi, '/\\^a\\\\/b\\+\\$/gi'],
      ['Promise', Promise.resolve(1), 'Promise {}'],
      ['WeakMap', new WeakMap(), 'WeakMap {}'],
      [
        'WeakSet with a property',
        Object.assign(new WeakSet(), { a: 1 }),
        'WeakSet {}',
      ],
      ['boxed symbol', Object(Symbol('id')), 'Symbol(id)'],
    ]);
  });

  it('prints what toJSON() returns, once', () => {
    checkCases([
      ['object', { a: 1, toJSON: () => ({ b: 2 }) }, '{\n  "b": 2,\n}'],
      ['string', { toJSON: () => 'text' }, '"text"'],
      ['URL', new URL('https://poku.io/docs'), '"https://poku.io/docs"'],
      ['property that is not a method', { toJSON: 1 }, '{\n  "toJSON": 1,\n}'],
      [
        'toJSON() inside what toJSON() returned',
        { toJSON: () => ({ toJSON: () => 1 }) },
        '{\n  "toJSON": [Function],\n}',
      ],
    ]);
  });

  it('tells circular references from repeated ones', () => {
    const repeated = { a: 1 };

    checkCases([
      [
        'circular',
        createCircular(),
        '{\n  "list": [\n    [Circular],\n  ],\n  "name": "root",\n}',
      ],
      [
        'repeated',
        [repeated, repeated],
        '[\n  {\n    "a": 1,\n  },\n  {\n    "a": 1,\n  },\n]',
      ],
    ]);
  });

  it('prints values from another realm as the ones from this realm', () => {
    checkCases([
      [
        'nested values',
        runInNewContext('[new Map([[1, new Date(0)]]), new Error("a")]'),
        '[\n  Map {\n    1 => 1970-01-01T00:00:00.000Z,\n  },\n  [Error: a],\n]',
      ],
      [
        'ArrayBuffer',
        runInNewContext('new Uint8Array([1, 255]).buffer'),
        'ArrayBuffer [\n  1,\n  -1,\n]',
      ],
      [
        'subclass of ArrayBuffer',
        runInNewContext('new (class Bytes extends ArrayBuffer {})(1)'),
        'Bytes [\n  0,\n]',
      ],
      [
        'DataView over a part of its buffer',
        runInNewContext('new DataView(new Uint8Array([1, 2, 3]).buffer, 1, 1)'),
        'DataView [\n  2,\n]',
      ],
      [
        'typed array',
        runInNewContext('new Uint8Array([1, 255])'),
        'Uint8Array [\n  1,\n  255,\n]',
      ],
      ['Set', runInNewContext('new Set([1])'), 'Set {\n  1,\n}'],
      ['RegExp', runInNewContext('/a/g'), '/a/g'],
      ['WeakMap', runInNewContext('new WeakMap()'), 'WeakMap {}'],
      ['Symbol object', runInNewContext('Object(Symbol("a"))'), 'Symbol(a)'],
      [
        'error with a tag of its own',
        runInNewContext(
          'new (class Tagged extends Error { get [Symbol.toStringTag]() { return "Tagged"; } })("a")'
        ),
        '[Error: a]',
      ],
    ]);
  });
});

describe('Snapshot value: the same text on every machine', () => {
  it('orders keys by code unit, and leaves symbols as declared', () => {
    const value = {
      ä: 1,
      z: 2,
      B: 3,
      a: 4,
      10: 5,
      9: 6,
      [Symbol('z')]: 7,
      [Symbol('a')]: 8,
    };

    assert.strictEqual(
      serializeSnapshot(value),
      '{\n  "10": 5,\n  "9": 6,\n  "B": 3,\n  "a": 4,\n  "z": 2,\n  "ä": 1,\n  Symbol(z): 7,\n  Symbol(a): 8,\n}'
    );
  });

  it('leaves out what a runtime keeps inside its own objects', () => {
    checkCases([
      ['URLSearchParams', new URLSearchParams('a=1'), 'URLSearchParams {}'],
      ['AbortController', new AbortController(), 'AbortController {}'],
      ['TextEncoder', new TextEncoder(), 'TextEncoder {}'],
      [
        'class that extends EventTarget',
        new Channel(),
        'Channel {\n  "topic": "news",\n}',
      ],
      [
        'class that extends EventEmitter',
        new Store(),
        'Store {\n  "_events": {},\n  "_eventsCount": 0,\n  "_maxListeners": undefined,\n  "items": 1,\n}',
      ],
    ]);

    if (typeof Headers === 'function')
      assert.strictEqual(
        serializeSnapshot(new Headers({ a: '1' })),
        'Headers {}',
        'Headers'
      );
  });

  it('gives iterators the same name', () => {
    checkCases([
      ['Array', [1].values(), 'Iterator {}'],
      ['Map', new Map().entries(), 'Iterator {}'],
      ['String', 'a'[Symbol.iterator](), 'Iterator {}'],
      ['URLSearchParams', new URLSearchParams('a=1').keys(), 'Iterator {}'],
      ['generator', (function* () {})(), '{}'],
    ]);
  });
});

describe('Snapshot value: DOM environments', () => {
  it('names the window instead of printing everything it holds', () => {
    class Window {
      document = {};
    }

    const window = new Window();

    Reflect.set(globalThis, 'window', window);

    try {
      assert.strictEqual(
        serializeSnapshot({ view: window }),
        '{\n  "view": [Window],\n}'
      );
    } finally {
      Reflect.deleteProperty(globalThis, 'window');
    }
  });
});

describe('Snapshot value: registered serializers', () => {
  it('uses them at any depth, with circular references tracked', () => {
    const box = new Box(undefined);
    const dispose = registerSerializer({
      name: 'test.snapshot-box',
      test: (value) => value instanceof Box,
      serialize: (value, serializeValue) =>
        `Box(${serializeValue((value as Box).content)})`,
    });

    Object.assign(box, { content: [new Box(1), box] });

    try {
      assert.strictEqual(
        serializeSnapshot({ box }),
        '{\n  "box": Box([\n      Box(1),\n      [Circular],\n    ]),\n}'
      );
    } finally {
      dispose();
    }
  });

  it('refuses a serializer that does not return a string', () => {
    const dispose = registerSerializer({
      name: 'test.snapshot-number',
      test: (value) => value instanceof Box,
      serialize: () => JSON.parse('1'),
    });

    try {
      assert.throws(() => serializeSnapshot(new Box(1)), {
        name: 'TypeError',
        message:
          'The value cannot be stored in a snapshot. Reason: TypeError: the serializer "test.snapshot-number" returned number instead of string',
      });
    } finally {
      dispose();
    }
  });
});

describe('Snapshot value: what cannot be read', () => {
  it('fails with the reason', () => {
    const cases: [name: string, value: unknown, reason: RegExp][] = [
      [
        'getter that throws',
        {
          list: [
            {
              get broken() {
                throw new RangeError('no access');
              },
            },
          ],
        },
        /^The value cannot be stored in a snapshot\. Reason: RangeError: no access$/,
      ],
      [
        'toJSON() that throws',
        {
          toJSON: () => {
            throw new Error('no JSON');
          },
        },
        /^The value cannot be stored in a snapshot\. Reason: Error: no JSON$/,
      ],
      [
        'thrown value that cannot be printed',
        {
          get broken() {
            throw Object.create(null);
          },
        },
        /^The value cannot be stored in a snapshot\. Reason: an error that cannot be printed$/,
      ],
      [
        'revoked proxy',
        { proxy: createRevoked() },
        /^The value cannot be stored in a snapshot\. Reason: TypeError: .*revoked/,
      ],
      [
        'getter that never reaches an end',
        createEndless(),
        /^The value cannot be stored in a snapshot\. Reason: RangeError: Maximum call stack/,
      ],
      [
        'repeated references that multiply',
        createShared(),
        /^The value cannot be stored in a snapshot\. Reason: RangeError: it takes more than 134217728 characters$/,
      ],
      [
        'array with an endless length',
        new Array(2 ** 32 - 1),
        /^The value cannot be stored in a snapshot\. Reason: RangeError: it takes more than 134217728 characters$/,
      ],
    ];

    for (const [name, value, reason] of cases)
      assert.throws(
        () => serializeSnapshot(value),
        { name: 'TypeError', message: reason },
        name
      );
  });
});

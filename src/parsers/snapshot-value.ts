import type { ValueSerializer } from '../@types/serializer.js';
import { EventEmitter } from 'node:events';
import { types } from 'node:util';
import { serializerRegistry } from '../configs/serializers.js';
import { normalizeLineBreaks } from './snapshot-format.js';

const INDENT = '  ';
const MAX_LENGTH = 2 ** 27;
const REGEXP_SYNTAX = /[$()*+.?[\\\]^{|}]/g;
const LISTS = new Set([
  'Arguments',
  'Array',
  'ArrayBuffer',
  'DataView',
  'Float32Array',
  'Float64Array',
  'Int8Array',
  'Int16Array',
  'Int32Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Uint16Array',
  'Uint32Array',
]);
const CLASSES_WITH_JSON_ONLY_ON_BUN = new Set([
  'FormData',
  'Headers',
  'URLSearchParams',
]);

const iteratorPrototype: object = Object.getPrototypeOf(
  Object.getPrototypeOf([].values())
);

const kindOf = (value: object): string =>
  Object.prototype.toString.call(value).slice(8, -1);

const isEnumerable = (owner: object, key: string | symbol): boolean =>
  Object.prototype.propertyIsEnumerable.call(owner, key);

const isIterator = (value: object): boolean =>
  iteratorPrototype.isPrototypeOf(value);

const classOf = (value: object): unknown => value.constructor;

const nameOf = (value: object): string => {
  const creator = classOf(value);

  if (creator === Object && isIterator(value)) return 'Iterator';

  return (typeof creator === 'function' && creator.name) || 'Object';
};

const globalNameOf = (creator: unknown): string | undefined => {
  if (typeof creator !== 'function') return;
  if (Reflect.get(globalThis, creator.name) === creator) return creator.name;
};

const isRuntimeClass = (creator: unknown): boolean => {
  const name = globalNameOf(creator);

  return (
    name !== undefined && name !== 'Object' && !isEnumerable(globalThis, name)
  );
};

const extendsRuntimeClass = (value: object): boolean => {
  const prototype: object | null = Object.getPrototypeOf(value);

  return (
    prototype !== null &&
    (isRuntimeClass(classOf(prototype)) || extendsRuntimeClass(prototype))
  );
};

const symbolsOf = (value: object): symbol[] => {
  const symbols = Object.getOwnPropertySymbols(value).filter((symbol) =>
    isEnumerable(value, symbol)
  );
  const areInternal =
    symbols.length > 0 &&
    (value instanceof EventEmitter ||
      isIterator(value) ||
      extendsRuntimeClass(value));

  return areInternal ? [] : symbols;
};

const keysOf = (value: object): (string | symbol)[] => [
  ...Object.keys(value).sort(),
  ...symbolsOf(value),
];

const toJSONOf = (value: object): (() => unknown) | undefined => {
  const { toJSON }: { toJSON?: unknown } = value;

  if (typeof toJSON !== 'function') return;

  const name = globalNameOf(classOf(value));

  if (name && CLASSES_WITH_JSON_ONLY_ON_BUN.has(name)) return;

  return () => toJSON.call(value);
};

const isMap = (value: object): value is Map<unknown, unknown> =>
  kindOf(value) === 'Map';

const isSet = (value: object): value is Set<unknown> => kindOf(value) === 'Set';

const isArrayBuffer = (value: object): value is ArrayBuffer =>
  kindOf(value) === 'ArrayBuffer';

const isDataView = (value: object): value is DataView =>
  kindOf(value) === 'DataView';

const isError = (value: object): boolean =>
  kindOf(value) === 'Error' ||
  value instanceof Error ||
  types.isNativeError(value);

const isList = (value: object): value is ArrayLike<unknown> =>
  LISTS.has(kindOf(value));

const readList = (list: ArrayLike<unknown>): ArrayLike<unknown> => {
  if (isArrayBuffer(list)) return new Int8Array(list);
  if (isDataView(list))
    return new Int8Array(list.buffer, list.byteOffset, list.byteLength);

  return list;
};

const iterate = <Item>(iterator: Iterator<Item>): Iterable<Item> => ({
  [Symbol.iterator]: () => iterator,
});

const checkLength = (length: number): void => {
  if (length > MAX_LENGTH)
    throw new RangeError(`it takes more than ${MAX_LENGTH} characters`);
};

const findSerializer = (value: object): ValueSerializer | undefined => {
  for (const serializer of serializerRegistry.values())
    if (serializer.test(value)) return serializer;
};

const printPrimitive = (value: unknown): string => {
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'function') return '[Function]';
  if (Object.is(value, -0)) return '-0';

  return String(value);
};

const printWithoutItems = (value: object): string | undefined => {
  const kind = kindOf(value);

  switch (kind) {
    case 'WeakMap':
    case 'WeakSet':
      return `${kind} {}`;
    case 'Function':
    case 'GeneratorFunction':
      return '[Function]';
    case 'Symbol':
      return Symbol.prototype.toString.call(value);
    case 'Date':
      return Number.isNaN(Number(value))
        ? 'Date { NaN }'
        : Date.prototype.toISOString.call(value);
    case 'RegExp':
      return RegExp.prototype.toString
        .call(value)
        .replace(REGEXP_SYNTAX, '\\$&');
  }

  if (isError(value)) return `[${Error.prototype.toString.call(value)}]`;
  if (value === Reflect.get(globalThis, 'window')) return `[${nameOf(value)}]`;
};

const printRegistered = (
  serializer: ValueSerializer,
  value: object,
  printItem: (item: unknown) => string
): string => {
  const text: unknown = serializer.serialize(value, printItem);

  if (typeof text === 'string') return text;

  throw new TypeError(
    `the serializer "${serializer.name}" returned ${typeof text} instead of string`
  );
};

const printItems = (
  value: object,
  printItem: (item: unknown) => string,
  indentation: string
): string => {
  let length = 0;

  const toLine = (item: string): string => {
    const line = `\n${indentation}${INDENT}${item},`;

    length += line.length;
    checkLength(length);

    return line;
  };

  const enclose = (opening: string, lines: string[], closing: string) =>
    lines.length === 0
      ? `${opening}${closing}`
      : `${opening}${lines.join('')}\n${indentation}${closing}`;

  if (isMap(value))
    return enclose(
      'Map {',
      Array.from(iterate(value.entries()), ([key, item]) =>
        toLine(`${printItem(key)} => ${printItem(item)}`)
      ),
      '}'
    );

  if (isSet(value))
    return enclose(
      'Set {',
      Array.from(iterate(value.values()), (item) => toLine(printItem(item))),
      '}'
    );

  if (isList(value)) {
    const list = readList(value);
    const name =
      kindOf(value) === 'Arguments' ? 'Arguments' : value.constructor.name;

    checkLength(list.length);

    return enclose(
      name === 'Array' ? '[' : `${name} [`,
      Array.from({ length: list.length }, (_, index) =>
        toLine(index in list ? printItem(list[index]) : '')
      ),
      ']'
    );
  }

  const name = nameOf(value);

  return enclose(
    name === 'Object' ? '{' : `${name} {`,
    keysOf(value).map((key) =>
      toLine(`${printItem(key)}: ${printItem(Reflect.get(value, key))}`)
    ),
    '}'
  );
};

const print = (
  value: unknown,
  ancestors: Set<object>,
  indentation: string,
  isFromJSON = false
): string => {
  if (typeof value !== 'object' || value === null) return printPrimitive(value);
  if (ancestors.has(value)) return '[Circular]';

  const printItem = (item: unknown): string =>
    print(item, ancestors, indentation + INDENT);

  ancestors.add(value);

  try {
    const serializer = findSerializer(value);
    if (serializer) return printRegistered(serializer, value, printItem);

    const text = printWithoutItems(value);
    if (text !== undefined) return text;

    const toJSON = isFromJSON ? undefined : toJSONOf(value);
    if (toJSON) return print(toJSON(), ancestors, indentation, true);

    return printItems(value, printItem, indentation);
  } finally {
    ancestors.delete(value);
  }
};

const describeError = (error: unknown): string => {
  try {
    return String(error);
  } catch {
    return 'an error that cannot be printed';
  }
};

export const serializeSnapshot = (value: unknown): string => {
  try {
    return normalizeLineBreaks(print(value, new Set(), ''));
  } catch (error) {
    throw new TypeError(
      `The value cannot be stored in a snapshot. Reason: ${describeError(error)}`
    );
  }
};

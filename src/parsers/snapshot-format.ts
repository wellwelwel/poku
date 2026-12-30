import type { SnapshotLiteral } from '../@types/snapshot.js';

const HEADER =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot';
const CARRIAGE_RETURN = /\r/g;
const CARRIAGE_RETURN_LINE_BREAK = /\r\n?/g;
const BLANK = /\s/;
const NUMBER = /\d+/g;
const NUMBER_LENGTH = 16;
const CONFLICT_MARKER = /(?:^|\n)(?:<{7}|>{7})[ \n]/;
const CONFLICT_MARKER_IN_TEXT = /\n(?=(?:<{7}|>{7})[ \n])/g;
const RESERVED_IN_LITERAL = /[`\\]|\$\{/g;
const LONE_SURROGATE = /\p{Surrogate}/gu;
const ESCAPE = /\\(?:u([\da-f]{4})|(r)|([^\w\n]))|\\|\$\{/g;

const lineOf = (content: string, position: number): number =>
  content.slice(0, position).split('\n').length;

const problemAt = (
  content: string,
  position: number,
  problem: string
): SyntaxError =>
  new SyntaxError(
    `Line ${lineOf(content, position)}: ${problem}. Fix it, or delete the file and run the tests again to store the current values`
  );

const checkConflicts = (content: string): void => {
  const marker = CONFLICT_MARKER.exec(content);
  if (!marker) return;

  const markerStart = marker.index + marker[0].search(/[<>]/);

  throw problemAt(content, markerStart, 'a merge conflict was not resolved');
};

const readHeader = (content: string): number => {
  if (content.startsWith(`${HEADER}\n`)) return HEADER.length;

  throw problemAt(
    content,
    0,
    `this is not a snapshot of Poku, which starts with "${HEADER}"`
  );
};

const skipBlank = (content: string, start: number): number => {
  let position = start;

  while (position < content.length && BLANK.test(content[position])) position++;

  return position;
};

const skipSyntax = (
  content: string,
  position: number,
  syntax: string,
  entryStart: number
): number => {
  if (content.startsWith(syntax, position)) return position + syntax.length;

  throw problemAt(
    content,
    position,
    `expected ${syntax} in the entry that starts on line ${lineOf(content, entryStart)} (an entry is written as exports[\`name\`] = \`value\`;)`
  );
};

const readLiteral = (content: string, start: number): SnapshotLiteral => {
  let end = start;

  while (end < content.length && content[end] !== '`')
    end += content[end] === '\\' ? 2 : 1;

  if (end >= content.length)
    throw problemAt(content, start, 'the file ends before this entry does');

  const text = content
    .slice(start, end)
    .replace(
      ESCAPE,
      (
        found: string,
        unicode: string | undefined,
        carriageReturn: string | undefined,
        character: string | undefined,
        offset: number
      ) => {
        if (unicode) return String.fromCharCode(Number.parseInt(unicode, 16));
        if (carriageReturn) return '\r';
        if (character) return character;

        throw problemAt(
          content,
          start + offset,
          `expected \\${found} instead of ${found}`
        );
      }
    );

  return { text, end };
};

const escapeLiteral = (text: string): string =>
  text
    .replace(RESERVED_IN_LITERAL, '\\$&')
    .replace(CARRIAGE_RETURN, '\\r')
    .replace(
      LONE_SURROGATE,
      (surrogate) => `\\u${surrogate.charCodeAt(0).toString(16)}`
    )
    .replace(CONFLICT_MARKER_IN_TEXT, '\n\\');

const orderOf = (name: string): string =>
  `${name.replace(NUMBER, (digits) => digits.padStart(NUMBER_LENGTH, '0'))}\0${name}`;

export const parseSnapshotFile = (content: string): Map<string, string> => {
  const entries = new Map<string, string>();
  const text = content.replace(CARRIAGE_RETURN_LINE_BREAK, '\n');

  checkConflicts(text);

  let position = skipBlank(text, readHeader(text));

  while (position < text.length) {
    const start = position;
    const key = readLiteral(text, skipSyntax(text, start, 'exports[`', start));
    const value = readLiteral(text, skipSyntax(text, key.end, '`] = `', start));
    const end = skipSyntax(text, value.end, '`;', start);

    if (entries.has(key.text))
      throw problemAt(text, start, 'the name of this entry is already in use');

    entries.set(key.text, value.text);
    position = skipBlank(text, end);
  }

  return entries;
};

export const printSnapshotFile = (
  entries: ReadonlyMap<string, string>
): string => {
  const printed = Array.from(entries, ([name, value]) => ({
    order: orderOf(name),
    text: `exports[\`${escapeLiteral(name)}\`] = \`${escapeLiteral(value)}\`;`,
  }))
    .sort((left, right) => (left.order < right.order ? -1 : 1))
    .map(({ text }) => text);

  return `${[HEADER, ...printed].join('\n\n')}\n`;
};

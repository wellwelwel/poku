import type { SnapshotLiteral } from '../@types/snapshot-format.js';

const HEADER =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot';
const HEADER_PATTERN = /^\uFEFF?\/\/ \S+ Snapshot v(\S+), \S+\n/;
const CARRIAGE_RETURN = /\r/g;
const CARRIAGE_RETURN_LINE_BREAK = /\r\n?/g;
const BLANK = /\s/;
const CONFLICT_MARKER = /(?:^|\n)(?:<{7}|>{7})[ \n]/;
const CONFLICT_MARKER_IN_TEXT = /\n(?=(?:<{7}|>{7})[ \n])/g;
const RESERVED_IN_LITERAL = /[`\\]|\$\{/g;
const LONE_SURROGATE = /\p{Surrogate}/gu;
const ESCAPE =
  /\\(?:u([\da-fA-F]{4})|x([\da-fA-F]{2})|([0bfnrtv])|([^\w\n]))|\\|\$\{/g;
const CONTROL_ESCAPES: Record<string, string> = {
  0: '\0',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
};
const COMMA_RANK = 44;
const ORDER_AFTER_COMMA =
  './:;<=>?@[\\]^_`{|}~\x7f-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const isDigit = (character: string): boolean =>
  character >= '0' && character <= '9';

const startsNumber = (character: string): boolean =>
  character >= '1' && character <= '9';

const countDigits = (text: string, start: number): number => {
  let end = start;

  while (end < text.length && isDigit(text[end])) end++;

  return end - start;
};

const rankOf = (character: string): number => {
  const position = ORDER_AFTER_COMMA.indexOf(character);

  return position === -1 ? character.charCodeAt(0) : COMMA_RANK + 1 + position;
};

const compareNaturally = (left: string, right: string): number => {
  const shortest = Math.min(left.length, right.length);
  let index = 0;
  let isInsideNumber = false;

  while (index < shortest && left[index] === right[index]) {
    isInsideNumber = isInsideNumber
      ? isDigit(left[index])
      : startsNumber(left[index]);
    index++;
  }

  if (index === shortest) return left.length - right.length;

  if (
    isInsideNumber ||
    (startsNumber(left[index]) && startsNumber(right[index]))
  ) {
    const difference = countDigits(left, index) - countDigits(right, index);

    if (difference !== 0) return difference;
  }

  return rankOf(left[index]) - rankOf(right[index]);
};

const lineOf = (content: string, position: number): number =>
  content.slice(0, position).split('\n').length;

const problemAt = (
  content: string,
  position: number,
  problem: string
): SyntaxError =>
  new SyntaxError(`Line ${lineOf(content, position)}: ${problem}`);

const checkConflicts = (content: string): void => {
  const marker = CONFLICT_MARKER.exec(content);
  if (!marker) return;

  const markerStart = marker.index + marker[0].search(/[<>]/);

  throw problemAt(content, markerStart, 'a merge conflict was not resolved.');
};

const readHeader = (content: string): number => {
  const header = HEADER_PATTERN.exec(content);

  if (!header) throw problemAt(content, 0, `expected the header "${HEADER}".`);
  if (header[1] !== '1')
    throw problemAt(
      content,
      0,
      `expected version 1 of the format, but the header says version ${header[1]}.`
    );

  return header[0].length;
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
    `expected ${syntax} in the entry that starts on line ${lineOf(content, entryStart)}. An entry is written as exports[\`name\`] = \`value\`;`
  );
};

const readLiteral = (content: string, start: number): SnapshotLiteral => {
  let end = start;

  while (end < content.length && content[end] !== '`')
    end += content[end] === '\\' ? 2 : 1;

  if (end >= content.length)
    throw problemAt(content, start, 'the file ends before this entry does.');

  const text = content
    .slice(start, end)
    .replace(
      ESCAPE,
      (
        found: string,
        unicode: string | undefined,
        hexadecimal: string | undefined,
        control: string | undefined,
        character: string | undefined,
        offset: number
      ) => {
        const code = unicode ?? hexadecimal;

        if (code) return String.fromCharCode(Number.parseInt(code, 16));
        if (control) return CONTROL_ESCAPES[control];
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

const addLineBreaks = (value: string): string =>
  value.includes('\n') ? `\n${value}\n` : value;

const removeLineBreaks = (value: string): string =>
  value.startsWith('\n') && value.endsWith('\n') ? value.slice(1, -1) : value;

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
      throw problemAt(text, start, 'the name of this entry is already in use.');

    entries.set(key.text, removeLineBreaks(value.text));
    position = skipBlank(text, end);
  }

  return entries;
};

export const printSnapshotFile = (
  entries: ReadonlyMap<string, string>
): string => {
  const printed = Array.from(entries)
    .sort(([left], [right]) => compareNaturally(left, right))
    .map(
      ([key, value]) =>
        `exports[\`${escapeLiteral(key)}\`] = \`${escapeLiteral(addLineBreaks(value))}\`;`
    );

  return `${[HEADER, ...printed].join('\n\n')}\n`;
};

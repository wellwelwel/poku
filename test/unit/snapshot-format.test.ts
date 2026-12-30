import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import {
  parseSnapshotFile,
  printSnapshotFile,
} from '../../src/parsers/snapshot-format.js';

const header =
  '// Poku Snapshot v1, https://poku.io/docs/documentation/assert/snapshot';

const texts: [name: string, text: string][] = [
  ['empty', ''],
  ['backtick', 'a`b'],
  ['template syntax', '${a} \\${b} $ {c}'],
  ['backslashes', '\\ \\\\ \\` \\n \\u0041'],
  ['line break', 'a\nb'],
  ['line breaks at both ends', '\na\n'],
  ['only line breaks', '\n\n'],
  ['CR', 'a\rb\r'],
  ['CRLF', '\r\na\r\nb\r\n'],
  ['Unicode', 'é 日本語 😀 \u2028 \u2029 \ufeff'],
  ['control characters', '\x00\x07\x1b[31m\x7f\t'],
  ['half of an emoji', 'a\ud83d b\ude00'],
  ['spaces around', '  a  '],
  ['snapshot entry', '`;\n\nexports[`a`] = `b`;\n'],
  ['merge conflict', '<<<<<<< HEAD\na\n=======\nb\n>>>>>>> branch'],
];

describe('Snapshot file: writing', () => {
  it('writes one entry for each name', () => {
    const entries = new Map([
      ['many lines', '[\n  1\n]'],
      ['a `name` with \\ and ${syntax}', '"`${a}` \\ b"'],
    ]);

    assert.strictEqual(
      printSnapshotFile(entries),
      `${header}

exports[\`a \\\`name\\\` with \\\\ and \\\${syntax}\`] = \`"\\\`\\\${a}\\\` \\\\ b"\`;

exports[\`many lines\`] = \`[
  1
]\`;
`
    );
  });

  it('sorts the names, with the numbers by their value', () => {
    const sorted = [
      '',
      '1',
      'Item',
      'item 9',
      'item 010',
      'item 10',
      'item 19 of 20',
      'item 19 of 100',
      'item 100',
      'item-a',
      'itemA',
      'item_a',
      'itema',
      'é',
    ];
    const entries = sorted.map((name): [string, string] => [name, '1']);

    assert.deepStrictEqual(
      [
        ...parseSnapshotFile(
          printSnapshotFile(new Map(entries.reverse()))
        ).keys(),
      ],
      sorted
    );
  });

  it('does not depend on the order in which the entries were added', () => {
    const names = ['b', 'a\x00', 'a', '10', '9', '1', '01', 'B', 'é', '-', ''];
    const entries = names.map((name): [string, string] => [name, '1']);

    assert.strictEqual(
      printSnapshotFile(new Map(entries)),
      printSnapshotFile(new Map([...entries].reverse()))
    );
  });
});

describe('Snapshot file: round trip', () => {
  it('reads back every name and value, and writes the same file again', () => {
    const entries = new Map(
      texts.flatMap(([name, text]): [string, string][] => [
        [text, name],
        [name, text],
      ])
    );
    const printed = printSnapshotFile(entries);
    const stored = Buffer.from(printed).toString();
    const parsed = parseSnapshotFile(stored);

    for (const [name, text] of texts) {
      assert.strictEqual(parsed.get(name), text, `value: ${name}`);
      assert.strictEqual(parsed.get(text), name, `name: ${name}`);
    }

    assert.strictEqual(parsed.size, entries.size, 'number of entries');
    assert.strictEqual(printSnapshotFile(parsed), printed, 'same file');
  });

  it('reads the same entries when Git checks the file out with CRLF', () => {
    const entries = new Map(texts);
    const checkedOut = printSnapshotFile(entries).replace(/\n/g, '\r\n');

    assert.deepStrictEqual(
      [...parseSnapshotFile(checkedOut)].sort(),
      [...entries].sort()
    );
  });

  it('keeps a file without entries', () => {
    const printed = printSnapshotFile(new Map());

    assert.strictEqual(printed, `${header}\n`);
    assert.strictEqual(parseSnapshotFile(printed).size, 0);
  });
});

describe('Snapshot file: reading', () => {
  it('accepts a file that an editor saved with other blank lines', () => {
    const content = `${header}\nexports[\`a\`] = \`1\`;\nexports[\`b\`] = \`2\`;\n  \n\n`;

    assert.deepStrictEqual(
      [...parseSnapshotFile(content)],
      [
        ['a', '1'],
        ['b', '2'],
      ]
    );
  });
});

describe('Snapshot file: refusing what cannot be trusted', () => {
  it('says the line and the problem', () => {
    const cases: [name: string, lines: string[], problem: RegExp][] = [
      [
        'empty file',
        [],
        /^Line 1: this is not a snapshot of Poku, which starts with "\/\/ Poku Snapshot v1, .+"\. Fix it, or delete the file and run the tests again/,
      ],
      [
        'file without a header',
        ['exports[`a`] = `1`;', ''],
        /^Line 1: this is not a snapshot of Poku/,
      ],
      [
        'header cut short',
        ['// Poku Snapshot v1, https://poku'],
        /^Line 1: this is not a snapshot of Poku/,
      ],
      [
        'another version of the header',
        [header.replace('v1', 'v2'), '', 'exports[`a`] = `1`;', ''],
        /^Line 1: this is not a snapshot of Poku/,
      ],
      [
        'text before the header',
        ['// saved by hand', header, ''],
        /^Line 1: this is not a snapshot of Poku/,
      ],
      [
        'conflict between entries',
        [header, '', '<<<<<<< HEAD', 'exports[`a`] = `1`;', '======='],
        /^Line 3: a merge conflict was not resolved\. Fix it, or delete the file/,
      ],
      [
        'conflict inside a value',
        [header, '', 'exports[`a`] = `{', '<<<<<<< HEAD', '  "a": 1,'],
        /^Line 4: a merge conflict was not resolved\./,
      ],
      [
        'end of a conflict left behind',
        [header, '', 'exports[`a`] = `{', '>>>>>>> branch', '}`;', ''],
        /^Line 4: a merge conflict was not resolved\./,
      ],
      [
        'value cut short',
        [header, '', 'exports[`a`] = `1`;', '', 'exports[`b`] = `', '{'],
        /^Line 5: the file ends before this entry does\./,
      ],
      [
        'name cut short',
        [header, '', 'exports[`a'],
        /^Line 3: the file ends before this entry does\./,
      ],
      [
        'value that was never closed',
        [header, '', 'exports[`a`] = `1;', '', 'exports[`b`] = `2`;', ''],
        /^Line 5: expected `; in the entry that starts on line 3 \(an entry is written as /,
      ],
      [
        'code instead of an entry',
        [header, '', 'process.exit(1);', ''],
        /^Line 3: expected exports\[` in the entry that starts on line 3 \(an entry is written as /,
      ],
      [
        'code inside a value',
        [header, '', 'exports[`a`] = `', '${process.exit(1)}', '`;', ''],
        /^Line 4: expected \\\$\{ instead of \$\{\./,
      ],
      [
        'escape that Poku does not write',
        [header, '', 'exports[`a`] = `\\x00`;', ''],
        /^Line 3: expected \\\\ instead of \\\./,
      ],
      [
        'name used twice',
        [header, '', 'exports[`a`] = `1`;', '', 'exports[`a`] = `2`;', ''],
        /^Line 5: the name of this entry is already in use\./,
      ],
    ];

    for (const [name, lines, problem] of cases)
      assert.throws(
        () => parseSnapshotFile(lines.join('\n')),
        { name: 'SyntaxError', message: problem },
        name
      );
  });

  it('counts the lines of a file with CRLF as an editor does', () => {
    const content = [header, '', 'exports[`a`] = `', '{', '}', '`', ''].join(
      '\r\n'
    );

    assert.throws(() => parseSnapshotFile(content), {
      name: 'SyntaxError',
      message: /^Line 6: /,
    });
  });
});

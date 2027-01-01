import { mkdir, rm, writeFile } from 'node:fs/promises';
import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { readStoredText } from '../../src/services/file-snapshot-text.js';

const directory = 'test/__fixtures__/.temp/file-snapshot-text';
const path = `${directory}/stored.txt`;
const large = 'Olá, 世界 🐷\n'.repeat(20_000);

const compareWith = async (stored: string | Uint8Array, text: string) => {
  await writeFile(path, stored);

  return readStoredText(path, text);
};

await rm(directory, { recursive: true, force: true });
await mkdir(directory, { recursive: true });

await describe('A text and the file that stores it', async () => {
  const equal: [situation: string, stored: string, text: string][] = [
    ['the same text', 'a\nb\n', 'a\nb\n'],
    ['nothing in both', '', ''],
    ['characters of every size', 'aç世🐷', 'aç世🐷'],
    ['a large text', large, large],
    ['a small text after a large one', 'a', 'a'],
    ['a byte order mark in both', '\uFEFFa', '\uFEFFa'],
    ['CRLF only in the file', 'a\r\nb\r\n', 'a\nb\n'],
    ['CRLF in both', 'a\r\nb\r\n', 'a\r\nb\r\n'],
    ['half of an emoji, which no file can hold', 'a\uFFFDb', 'a\uD83Db'],
    ['half of an emoji and CRLF in the file', '\uFFFD\r\n', '\uD83D\n'],
  ];

  for (const [situation, stored, text] of equal)
    await it(`are equal with ${situation}`, async () => {
      const { isSame } = await compareWith(stored, text);

      assert.strictEqual(isSame, true);
    });

  const different: [
    situation: string,
    stored: string,
    text: string,
    shown: string,
  ][] = [
    ['another text of the same size', 'a\nb', 'a\nc', 'a\nb'],
    ['more in the file', 'ab', 'a', 'ab'],
    ['more in the text', 'a', 'ab', 'a'],
    ['nothing in the file', '', 'a', ''],
    ['nothing in the text', 'a', '', 'a'],
    ['a line break at the end of the file', 'a\n', 'a', 'a\n'],
    ['a line break at the end of the text', 'a', 'a\n', 'a'],
    [
      'a large text that changes at the end',
      `${large}a`,
      `${large}b`,
      `${large}a`,
    ],
    ['a byte order mark in the file', '\uFEFFa', 'a', '\uFEFFa'],
    ['CRLF only in the text', 'a\nb', 'a\r\nb', 'a\nb'],
    ['CRLF in the file and another text', 'a\r\nb', 'a\nc', 'a\nb'],
    ['CRLF in both and another text', 'a\r\nb', 'a\r\nc', 'a\r\nb'],
  ];

  for (const [situation, stored, text, shown] of different)
    await it(`are different with ${situation}`, async () => {
      assert.deepStrictEqual(await compareWith(stored, text), {
        isSame: false,
        text: shown,
      });
    });

  await it('have nothing to compare without the file', () => {
    assert.deepStrictEqual(readStoredText(`${path}.missing`, 'a'), {
      isSame: false,
      text: undefined,
    });
  });

  await it('cannot be compared when the path is a folder', () => {
    assert.throws(() => readStoredText(directory, 'a'));
  });
});

await rm(directory, { recursive: true, force: true });

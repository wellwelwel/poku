import { assert } from '../../src/modules/essentials/assert.js';
import { describe } from '../../src/modules/helpers/describe.js';
import { it } from '../../src/modules/helpers/it.js';
import { printLines } from '../../src/parsers/snapshot-text.js';

describe('Snapshot text', () => {
  it('keeps what makes a text of several lines readable', () => {
    const cases: [name: string, text: string, printed: string][] = [
      ['HTML', '<a id="b">\n\t<i/>\n</a>', '"<a id="b">\n\t<i/>\n</a>"'],
      ['JSON', '{\n  "a": "b"\n}\n', '"{\n  "a": "b"\n}\n"'],
      ['Unicode', 'é\n日本語 😀', '"é\n日本語 😀"'],
    ];

    for (const [name, text, printed] of cases)
      assert.strictEqual(printLines(text), printed, name);
  });

  it('shows what could not be seen', () => {
    const cases: [name: string, text: string, printed: string][] = [
      ['CRLF', 'a\r\nb', '"a\\r\nb"'],
      ['color', '\x1b[1ma\n', '"\\u001b[1ma\n"'],
      ['half of an emoji', 'a\ud83d\n', '"a\\ud83d\n"'],
    ];

    for (const [name, text, printed] of cases)
      assert.strictEqual(printLines(text), printed, name);
  });

  it('never prints two texts in the same way', () => {
    const texts = [
      'a\nb\n',
      'a\\nb\n',
      'a\\\nb\n',
      'a\\\\nb\n',
      'a\tb\n',
      'a\\tb\n',
      'a"b\n',
      'a\\"b\n',
      'a\rb\n',
      'a\\rb\n',
      'a\x1bb\n',
      'a\\u001bb\n',
      'a\ud83db\n',
      'a\\ud83db\n',
    ];

    assert.strictEqual(new Set(texts.map(printLines)).size, texts.length);
  });
});

import { assert, test } from 'poku';

const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

test('snapshots', () => {
  for (let i = 0; i < 400; i++) {
    assert.snapshot(string, `string ${i}`);
    assert.snapshot(array, `array ${i}`);
    assert.snapshot(object, `object ${i}`);
  }
});

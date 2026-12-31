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
  for (let index = 0; index < 400; index++) {
    assert.snapshot(string, `string ${index}`);
    assert.snapshot(array, `array ${index}`);
    assert.snapshot(object, `object ${index}`);
  }
});

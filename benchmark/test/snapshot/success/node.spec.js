import test from 'node:test';

const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

test('snapshots', (t) => {
  for (let i = 0; i < 400; i++) {
    t.assert.snapshot(string);
    t.assert.snapshot(array);
    t.assert.snapshot(object);
  }
});

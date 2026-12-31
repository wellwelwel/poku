import test from 'node:test';

const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

test('snapshots', (context) => {
  for (let index = 0; index < 400; index++) {
    context.assert.snapshot(string);
    context.assert.snapshot(array);
    context.assert.snapshot(object);
  }
});

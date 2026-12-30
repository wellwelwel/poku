const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

Deno.test('snapshots', async (t) => {
  for (let i = 0; i < 400; i++) {
    await t.assertSnapshot(string);
    await t.assertSnapshot(array);
    await t.assertSnapshot(object);
  }
});

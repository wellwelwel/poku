const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

Deno.test('snapshots', async (context) => {
  for (let index = 0; index < 400; index++) {
    await context.assertSnapshot(string);
    await context.assertSnapshot(array);
    await context.assertSnapshot(object);
  }
});

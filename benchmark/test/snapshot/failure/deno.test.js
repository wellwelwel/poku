const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 200; i++) {
  Deno.test(`string ${i}`, async (t) => {
    await t.assertSnapshot(`${string}${Date.now()}`);
  });

  Deno.test(`array ${i}`, async (t) => {
    await t.assertSnapshot([...array, Date.now()]);
  });

  Deno.test(`object ${i}`, async (t) => {
    await t.assertSnapshot({ ...object, page: Date.now() });
  });
}

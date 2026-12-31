const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 200; index++) {
  Deno.test(`string ${index}`, async (context) => {
    await context.assertSnapshot(`${string}${Date.now()}`);
  });

  Deno.test(`array ${index}`, async (context) => {
    await context.assertSnapshot([...array, Date.now()]);
  });

  Deno.test(`object ${index}`, async (context) => {
    await context.assertSnapshot({ ...object, page: Date.now() });
  });
}

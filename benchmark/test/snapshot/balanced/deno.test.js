const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 100; index++) {
  Deno.test(`string ${index} (pass)`, async (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      await context.assertSnapshot(string);
    }
  });

  Deno.test(`array ${index} (pass)`, async (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      await context.assertSnapshot(array);
    }
  });

  Deno.test(`object ${index} (pass)`, async (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      await context.assertSnapshot(object);
    }
  });
}

for (let index = 0; index < 100; index++) {
  Deno.test(`string ${index} (fail)`, async (context) => {
    await context.assertSnapshot(`${string}${Date.now()}`);
  });

  Deno.test(`array ${index} (fail)`, async (context) => {
    await context.assertSnapshot([...array, Date.now()]);
  });

  Deno.test(`object ${index} (fail)`, async (context) => {
    await context.assertSnapshot({ ...object, page: Date.now() });
  });
}

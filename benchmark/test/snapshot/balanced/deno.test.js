const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 100; i++) {
  Deno.test(`string ${i} (pass)`, async (t) => {
    for (let j = 0; j < 6; j++) {
      await t.assertSnapshot(string);
    }
  });

  Deno.test(`array ${i} (pass)`, async (t) => {
    for (let j = 0; j < 6; j++) {
      await t.assertSnapshot(array);
    }
  });

  Deno.test(`object ${i} (pass)`, async (t) => {
    for (let j = 0; j < 6; j++) {
      await t.assertSnapshot(object);
    }
  });
}

for (let i = 0; i < 100; i++) {
  Deno.test(`string ${i} (fail)`, async (t) => {
    await t.assertSnapshot(`${string}${Date.now()}`);
  });

  Deno.test(`array ${i} (fail)`, async (t) => {
    await t.assertSnapshot([...array, Date.now()]);
  });

  Deno.test(`object ${i} (fail)`, async (t) => {
    await t.assertSnapshot({ ...object, page: Date.now() });
  });
}

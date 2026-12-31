import test from 'node:test';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 200; index++) {
  test(`string ${index}`, (context) => {
    context.assert.snapshot(`${string}${Date.now()}`);
  });

  test(`array ${index}`, (context) => {
    context.assert.snapshot([...array, Date.now()]);
  });

  test(`object ${index}`, (context) => {
    context.assert.snapshot({ ...object, page: Date.now() });
  });
}

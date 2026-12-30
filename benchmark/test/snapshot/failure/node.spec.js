import test from 'node:test';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 200; i++) {
  test(`string ${i}`, (t) => {
    t.assert.snapshot(`${string}${Date.now()}`);
  });

  test(`array ${i}`, (t) => {
    t.assert.snapshot([...array, Date.now()]);
  });

  test(`object ${i}`, (t) => {
    t.assert.snapshot({ ...object, page: Date.now() });
  });
}

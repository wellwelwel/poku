import test from 'node:test';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 100; i++) {
  test(`string ${i} (pass)`, (t) => {
    for (let j = 0; j < 6; j++) {
      t.assert.snapshot(string);
    }
  });

  test(`array ${i} (pass)`, (t) => {
    for (let j = 0; j < 6; j++) {
      t.assert.snapshot(array);
    }
  });

  test(`object ${i} (pass)`, (t) => {
    for (let j = 0; j < 6; j++) {
      t.assert.snapshot(object);
    }
  });
}

for (let i = 0; i < 100; i++) {
  test(`string ${i} (fail)`, (t) => {
    t.assert.snapshot(`${string}${Date.now()}`);
  });

  test(`array ${i} (fail)`, (t) => {
    t.assert.snapshot([...array, Date.now()]);
  });

  test(`object ${i} (fail)`, (t) => {
    t.assert.snapshot({ ...object, page: Date.now() });
  });
}

import test from 'node:test';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 100; index++) {
  test(`string ${index} (pass)`, (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      context.assert.snapshot(string);
    }
  });

  test(`array ${index} (pass)`, (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      context.assert.snapshot(array);
    }
  });

  test(`object ${index} (pass)`, (context) => {
    for (let repetition = 0; repetition < 6; repetition++) {
      context.assert.snapshot(object);
    }
  });
}

for (let index = 0; index < 100; index++) {
  test(`string ${index} (fail)`, (context) => {
    context.assert.snapshot(`${string}${Date.now()}`);
  });

  test(`array ${index} (fail)`, (context) => {
    context.assert.snapshot([...array, Date.now()]);
  });

  test(`object ${index} (fail)`, (context) => {
    context.assert.snapshot({ ...object, page: Date.now() });
  });
}

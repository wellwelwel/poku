import { expect, test } from '@jest/globals';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 100; i++) {
  test(`string ${i} (pass)`, () => {
    for (let j = 0; j < 6; j++) {
      expect(string).toMatchSnapshot();
    }
  });

  test(`array ${i} (pass)`, () => {
    for (let j = 0; j < 6; j++) {
      expect(array).toMatchSnapshot();
    }
  });

  test(`object ${i} (pass)`, () => {
    for (let j = 0; j < 6; j++) {
      expect(object).toMatchSnapshot();
    }
  });
}

for (let i = 0; i < 100; i++) {
  test(`string ${i} (fail)`, () => {
    expect(`${string}${Date.now()}`).toMatchSnapshot();
  });

  test(`array ${i} (fail)`, () => {
    expect([...array, Date.now()]).toMatchSnapshot();
  });

  test(`object ${i} (fail)`, () => {
    expect({ ...object, page: Date.now() }).toMatchSnapshot();
  });
}

import { expect, test } from '@jest/globals';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 100; index++) {
  test(`string ${index} (pass)`, () => {
    for (let repetition = 0; repetition < 6; repetition++) {
      expect(string).toMatchSnapshot();
    }
  });

  test(`array ${index} (pass)`, () => {
    for (let repetition = 0; repetition < 6; repetition++) {
      expect(array).toMatchSnapshot();
    }
  });

  test(`object ${index} (pass)`, () => {
    for (let repetition = 0; repetition < 6; repetition++) {
      expect(object).toMatchSnapshot();
    }
  });
}

for (let index = 0; index < 100; index++) {
  test(`string ${index} (fail)`, () => {
    expect(`${string}${Date.now()}`).toMatchSnapshot();
  });

  test(`array ${index} (fail)`, () => {
    expect([...array, Date.now()]).toMatchSnapshot();
  });

  test(`object ${index} (fail)`, () => {
    expect({ ...object, page: Date.now() }).toMatchSnapshot();
  });
}

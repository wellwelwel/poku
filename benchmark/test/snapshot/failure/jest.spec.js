import { expect, test } from '@jest/globals';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let i = 0; i < 200; i++) {
  test(`string ${i}`, () => {
    expect(`${string}${Date.now()}`).toMatchSnapshot();
  });

  test(`array ${i}`, () => {
    expect([...array, Date.now()]).toMatchSnapshot();
  });

  test(`object ${i}`, () => {
    expect({ ...object, page: Date.now() }).toMatchSnapshot();
  });
}

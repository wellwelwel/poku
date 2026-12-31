import { expect, test } from '@jest/globals';

const string = '<li>User</li>\n'.repeat(250);
const array = Array.from({ length: 25 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

for (let index = 0; index < 200; index++) {
  test(`string ${index}`, () => {
    expect(`${string}${Date.now()}`).toMatchSnapshot();
  });

  test(`array ${index}`, () => {
    expect([...array, Date.now()]).toMatchSnapshot();
  });

  test(`object ${index}`, () => {
    expect({ ...object, page: Date.now() }).toMatchSnapshot();
  });
}

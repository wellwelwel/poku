import { expect, test } from '@jest/globals';

const string = '<li>User</li>\n'.repeat(1_000);
const array = Array.from({ length: 100 }, (_, id) => ({
  id,
  name: `User ${id}`,
  active: true,
  roles: ['admin', 'editor'],
}));
const object = { page: 1, users: array };

test('snapshots', () => {
  for (let index = 0; index < 400; index++) {
    expect(string).toMatchSnapshot();
    expect(array).toMatchSnapshot();
    expect(object).toMatchSnapshot();
  }
});

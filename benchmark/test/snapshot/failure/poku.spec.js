import { assert, test } from 'poku';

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
    assert.snapshot(`${string}${Date.now()}`, `string ${index}`);
  });

  test(`array ${index}`, () => {
    assert.snapshot([...array, Date.now()], `array ${index}`);
  });

  test(`object ${index}`, () => {
    assert.snapshot({ ...object, page: Date.now() }, `object ${index}`);
  });
}

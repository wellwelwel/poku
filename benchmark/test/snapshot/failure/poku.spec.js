import { assert, test } from 'poku';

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
    assert.snapshot(`${string}${Date.now()}`, `string ${i}`);
  });

  test(`array ${i}`, () => {
    assert.snapshot([...array, Date.now()], `array ${i}`);
  });

  test(`object ${i}`, () => {
    assert.snapshot({ ...object, page: Date.now() }, `object ${i}`);
  });
}

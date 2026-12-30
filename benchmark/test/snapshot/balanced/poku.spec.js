import { assert, test } from 'poku';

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
      assert.snapshot(string, `string ${i}-${j}`);
    }
  });

  test(`array ${i} (pass)`, () => {
    for (let j = 0; j < 6; j++) {
      assert.snapshot(array, `array ${i}-${j}`);
    }
  });

  test(`object ${i} (pass)`, () => {
    for (let j = 0; j < 6; j++) {
      assert.snapshot(object, `object ${i}-${j}`);
    }
  });
}

for (let i = 0; i < 100; i++) {
  test(`string ${i} (fail)`, () => {
    assert.snapshot(`${string}${Date.now()}`, `string ${i}`);
  });

  test(`array ${i} (fail)`, () => {
    assert.snapshot([...array, Date.now()], `array ${i}`);
  });

  test(`object ${i} (fail)`, () => {
    assert.snapshot({ ...object, page: Date.now() }, `object ${i}`);
  });
}

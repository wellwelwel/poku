import { assert, test } from 'poku';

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
      assert.snapshot(string, `string ${index}-${repetition}`);
    }
  });

  test(`array ${index} (pass)`, () => {
    for (let repetition = 0; repetition < 6; repetition++) {
      assert.snapshot(array, `array ${index}-${repetition}`);
    }
  });

  test(`object ${index} (pass)`, () => {
    for (let repetition = 0; repetition < 6; repetition++) {
      assert.snapshot(object, `object ${index}-${repetition}`);
    }
  });
}

for (let index = 0; index < 100; index++) {
  test(`string ${index} (fail)`, () => {
    assert.snapshot(`${string}${Date.now()}`, `string ${index}`);
  });

  test(`array ${index} (fail)`, () => {
    assert.snapshot([...array, Date.now()], `array ${index}`);
  });

  test(`object ${index} (fail)`, () => {
    assert.snapshot({ ...object, page: Date.now() }, `object ${index}`);
  });
}

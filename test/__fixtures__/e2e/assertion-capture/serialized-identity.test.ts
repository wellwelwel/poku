import { assert } from '../../../../src/modules/index.js';
import {
  captureAssertions,
  registerSerializer,
} from '../../../../src/modules/plugins.js';

const box = { value: 'private-box-7e93' };
const dispose = registerSerializer({
  name: 'test.identity',
  test: (value) => value === box,
  serialize: () => 'Box(hidden)',
});

try {
  const result = await captureAssertions(() =>
    assert.strictEqual(box, null, 'Expected an empty slot')
  );
  result.report();
} finally {
  dispose();
}

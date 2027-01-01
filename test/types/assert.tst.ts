import { expect, test as typeTest } from 'tstyche';
import { assert, strict } from '../../src/modules/index.js';

typeTest('fileSnapshot receives only a text and a path', () => {
  expect(assert.fileSnapshot).type.toBeCallableWith('text', './file.txt');
  expect(assert.fileSnapshot).type.not.toBeCallableWith({}, './file.json');
  expect(assert.fileSnapshot).type.not.toBeCallableWith('text');
  expect(strict.fileSnapshot).type.toBe<typeof assert.fileSnapshot>();
});

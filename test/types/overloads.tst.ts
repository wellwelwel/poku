import { expect, test as typeTest } from 'tstyche';
import { describe, it, test } from '../../src/modules/index.js';

typeTest('it returns a promise only for asynchronous callbacks', () => {
  expect(it('title', () => {})).type.toBe<void>();
  expect(it(() => {})).type.toBe<void>();
  expect(it('title', async () => {})).type.toBe<Promise<void>>();
  expect(it(async () => {})).type.toBe<Promise<void>>();
});

typeTest('it requires a callback', () => {
  expect(it).type.not.toBeCallableWith('title');
});

typeTest('test shares every overload and modifier with it', () => {
  expect(test).type.toBe<typeof it>();
});

typeTest('describe returns a promise only for asynchronous callbacks', () => {
  expect(describe('title', () => {})).type.toBe<void>();
  expect(describe(() => {})).type.toBe<void>();
  expect(describe('title', async () => {})).type.toBe<Promise<void>>();
  expect(describe(async () => {})).type.toBe<Promise<void>>();
});

typeTest('describe accepts a title without a callback', () => {
  expect(describe('title')).type.toBe<void>();
  expect(describe('title', { background: false })).type.toBe<void>();
});

typeTest('it.only returns a promise only for asynchronous callbacks', () => {
  expect(it.only('title', () => {})).type.toBe<void>();
  expect(it.only(() => {})).type.toBe<void>();
  expect(it.only('title', async () => {})).type.toBe<Promise<void>>();
  expect(it.only(async () => {})).type.toBe<Promise<void>>();
});

typeTest('it.skip returns a promise only for asynchronous callbacks', () => {
  expect(it.skip('title', () => {})).type.toBe<void>();
  expect(it.skip(() => {})).type.toBe<void>();
  expect(it.skip('title', async () => {})).type.toBe<Promise<void>>();
  expect(it.skip(async () => {})).type.toBe<Promise<void>>();
});

typeTest('it.todo returns a promise only for asynchronous callbacks', () => {
  expect(it.todo('title')).type.toBe<void>();
  expect(it.todo('title', () => {})).type.toBe<void>();
  expect(it.todo('title', async () => {})).type.toBe<Promise<void>>();
});

typeTest('describe shares every modifier with it', () => {
  expect(describe.only).type.toBe<typeof it.only>();
  expect(describe.skip).type.toBe<typeof it.skip>();
  expect(describe.todo).type.toBe<typeof it.todo>();
});

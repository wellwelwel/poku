import { assert, describe, it, retry } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';

const suite = await captureAssertions(async () => {
  await describe('captured suite', async () => {
    await it('captured test', () => {
      assert.ok(true, 'captured assertion');
    });
    await it.todo('captured todo');
    await it.skip('captured skip', () => {});
    await retry(1, () => assert.ok(true, 'retried assertion'));
  });
  await describe('captured title');
});
const nested = await captureAssertions(async () => {
  const inner = await captureAssertions(() => it('inner test', () => {}));

  inner.report();
  assert.ok(true, 'outer assertion');
});

assert.ok(true, 'before the report');
suite.report();
nested.report();

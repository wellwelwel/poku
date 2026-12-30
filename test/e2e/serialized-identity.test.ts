import { strict as nodeAssert } from 'node:assert';
import { ext, inspectPoku } from '../__utils__/capture-cli.test.js';
import { it } from '../../src/modules/helpers/it.js';

for (const isolation of ['process', 'none']) {
  await it(`reports captured serialized values with isolation ${isolation}`, async () => {
    const result = await inspectPoku(
      `test/__fixtures__/e2e/assertion-capture/serialized-identity.test.${ext} --isolation=${isolation}`
    );
    nodeAssert.strictEqual(result.exitCode, 1);
    nodeAssert.match(result.stdout, /Expected an empty slot/);
    nodeAssert.match(result.stdout, /Box\(hidden\)/);
    nodeAssert.doesNotMatch(result.stdout + result.stderr, /private-box-7e93/);
  });
}

import { skip } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';

await captureAssertions(() => skip('reason of the skip'));

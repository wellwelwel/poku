import { poku } from '../../../../src/modules/index.js';
import { printEvents, recorder } from './reporters.js';

await poku('first.test.ts', {
  reporter: recorder('first run'),
  isolation: 'none',
  noExit: true,
});
await poku('second.test.ts', {
  reporter: recorder('second run'),
  isolation: 'none',
  noExit: true,
});

printEvents();

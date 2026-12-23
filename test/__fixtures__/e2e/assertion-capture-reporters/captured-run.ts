import process from 'node:process';
import { poku } from '../../../../src/modules/index.js';
import { captureAssertions } from '../../../../src/modules/plugins.js';
import { events, printEvents, recorder } from './reporters.js';

const [isolation] = process.argv.slice(2);

const captured = await captureAssertions(() =>
  poku('failing.test.ts', {
    reporter: recorder('captured run'),
    isolation,
    noExit: true,
  })
);

events.push('report');
captured.report();

printEvents();

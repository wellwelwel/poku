import type { ReporterEvents } from '../../../../src/@types/plugin.js';
import { poku } from '../../../../src/modules/index.js';
import {
  captureAssertions,
  createReporter,
} from '../../../../src/modules/plugins.js';
import { events, printEvents, recorder } from './reporters.js';

const totals: ReporterEvents['onRunResult'] = ({ results, timespan }) => {
  const isOwnTime = timespan.finished <= laterRunStart;

  events.push(`totals: ${results.passed} passed, own time: ${isOwnTime}`);
};

const captured = await captureAssertions(() =>
  poku('first.test.ts', {
    reporter: createReporter({ onRunResult: totals, onExit: totals }),
  })
);

const laterRunStart = new Date();

await poku('second.test.ts', {
  reporter: recorder('later run'),
  noExit: true,
});

captured.report();

printEvents();

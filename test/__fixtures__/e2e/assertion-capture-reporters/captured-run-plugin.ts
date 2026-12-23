import { poku } from '../../../../src/modules/index.js';
import {
  captureAssertions,
  definePlugin,
} from '../../../../src/modules/plugins.js';
import { events, printEvents, recorder } from './reporters.js';

const decorator = definePlugin({
  setup: ({ reporter }) => {
    const { onFileResult } = reporter;

    reporter.onTodoModifier({ message: 'direct call' });
    reporter.onFileResult = (result) => {
      events.push('decorated');
      Reflect.apply(onFileResult, reporter, [result]);
    };
  },
});

const captured = await captureAssertions(() =>
  poku('first.test.ts', {
    reporter: recorder('captured run'),
    plugins: [decorator],
    noExit: true,
  })
);

events.push('report');
captured.report();

printEvents();

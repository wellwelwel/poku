import { defineConfig, poku } from '../../../../src/modules/index.js';
import {
  createReporter,
  definePlugin,
} from '../../../../src/modules/plugins.js';

const receivedEvents: string[] = [];

const recordingReporter = (name: string) =>
  createReporter({
    onAssertionSuccess: ({ message }) => {
      receivedEvents.push(`${name} success: ${message}`);
    },
    onFileResult: ({ path }) => {
      receivedEvents.push(`${name} file: ${path.relative}`);
    },
    onExit: () => {
      receivedEvents.push(`${name} exit`);
    },
  });

const setupRun = definePlugin({
  setup: async () => {
    await poku('nested.test.ts', {
      reporter: recordingReporter('setup run'),
      plugins: [],
      noExit: true,
    });
  },
  teardown: () => {
    for (const event of receivedEvents)
      console.log(`reporter received ${event}`);
  },
});

export default defineConfig({
  reporter: recordingReporter('configured'),
  plugins: [setupRun],
});

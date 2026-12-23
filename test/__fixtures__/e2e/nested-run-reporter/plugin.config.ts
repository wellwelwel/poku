import { defineConfig, poku } from '../../../../src/modules/index.js';
import {
  createReporter,
  definePlugin,
} from '../../../../src/modules/plugins.js';

const nestedRun = definePlugin({
  setup: async () => {
    await poku('nested.test.ts', {
      reporter: 'poku',
      plugins: [],
      noExit: true,
    });
  },
});

export default defineConfig({
  reporter: createReporter({
    onFileResult: ({ path }) => {
      console.log(`reporter received file: ${path.relative}`);
    },
  }),
  plugins: [nestedRun],
});

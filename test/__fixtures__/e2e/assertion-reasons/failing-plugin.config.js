import { strict as nodeAssert } from 'node:assert';

export default {
  plugins: [
    {
      setup: () => nodeAssert.fail('reason of a plugin'),
    },
  ],
};

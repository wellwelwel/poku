const received = [];

export const withoutAssertionHooks = () => ({
  onRunStart() {},
  onFileStart() {},
  onItStart({ title }) {
    received.push(`test start: ${title}`);
  },
  onItEnd({ title }) {
    received.push(`test end: ${title}`);
  },
  onFileResult({ status, output }) {
    received.push(`file passed: ${status}`);
    if (output) console.log(output);
  },
  onRunResult() {
    for (const event of received) console.log(`reporter received ${event}`);
  },
  onExit() {},
});

export const withAssertionHooks = () => ({
  ...withoutAssertionHooks(),
  onAssertionSuccess({ message }) {
    received.push(`success: ${message}`);
  },
  onAssertionFailure({ assertOptions }) {
    received.push(`failure: ${assertOptions.message}`);
  },
});

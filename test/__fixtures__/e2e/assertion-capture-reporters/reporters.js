export const events = [];

export const printEvents = () => {
  for (const event of events) console.log(`reporter received ${event}`);
};

const hooksOf = (label) => ({
  record(event, detail) {
    events.push(`${label} ${event}: ${detail}`);
  },
  onRunStart() {},
  onFileStart() {},
  onSkipFile() {},
  onAssertionFailure() {},
  onDescribeAsTitle(title) {
    this.record('title', title);
  },
  onDescribeStart(event) {
    this.record('suite start', event.title);
  },
  onDescribeEnd(event) {
    this.record('suite end', event.title);
  },
  onItStart(event) {
    this.record('test start', event.title);
  },
  onItEnd(event) {
    this.record('test end', event.title);
  },
  onSkipModifier(event) {
    this.record('skip', event.message);
  },
  onTodoModifier(event) {
    this.record('todo', event.message);
  },
  onRetryStart(event) {
    this.record('retry start', event.attempt);
  },
  onRetryEnd(event) {
    this.record('retry end', event.attempt);
  },
  onAssertionSuccess(event) {
    this.record('success', event.message);
  },
  onFileResult(event) {
    this.record(
      event.status ? 'passed file' : 'failed file',
      event.path.relative
    );
  },
  onRunResult() {},
  onExit() {
    printEvents();
  },
});

export const recorder = (label) => () => hooksOf(label);

export const reporters = {
  plain: recorder('run'),
  inherited: () => Object.create(hooksOf('run')),
  frozen: () => Object.freeze(hooksOf('run')),
  unchangeable: () =>
    new Proxy(hooksOf('run'), { defineProperty: () => false }),
};

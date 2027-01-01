import type { ProcessAssertionOptions } from '../@types/assert.js';
import type { ValueSerializer } from '../@types/serializer.js';
import type { SnapshotCore, SnapshotFailure } from '../@types/snapshot.js';
import { AssertionError } from 'node:assert';
import { peekAssertionCapture } from '../configs/assertion-capture.js';
import { serializerRegistry } from '../configs/serializers.js';

export const missingTestFile: SnapshotFailure = {
  reason:
    'No test file is running to keep it. Take it in a test file, not in a hook of the config file, and await what takes it',
};

export const unreadableFile = (
  location: string,
  problem: string
): SnapshotFailure => ({ reason: `${location} cannot be read: ${problem}` });

class SnapshotText extends String {}

const textSerializer: ValueSerializer = {
  name: 'poku/snapshot',
  test: (value) => value instanceof SnapshotText,
  serialize: String,
};

const toText = (text: string | undefined): SnapshotText | undefined =>
  text === undefined ? undefined : new SnapshotText(text);

const showOnlyText = (): void => {
  Object.defineProperties(serializerRegistry, {
    size: { configurable: true, value: 1 },
    values: {
      configurable: true,
      value: () => [textSerializer].values(),
    },
  });
};

const showRegistry = (): void => {
  Reflect.deleteProperty(serializerRegistry, 'size');
  Reflect.deleteProperty(serializerRegistry, 'values');
};

const printOnlyText = (print: () => void): void => {
  showOnlyText();

  try {
    print();
  } finally {
    showRegistry();
  }
};

export const printAsText = (print: () => void): void => {
  const capture = peekAssertionCapture();

  if (!capture) {
    printOnlyText(print);
    return;
  }

  const { reports } = capture;
  const firstReport = reports.length;

  try {
    print();
  } finally {
    for (const report of reports.splice(firstReport))
      reports.push(() => printAsText(report));
  }
};

export const describeFailure = (
  name: string,
  { reason, values }: SnapshotFailure
): ProcessAssertionOptions => ({
  message: name ? `${name} › ${reason}` : reason,
  expected: values && `Expected (${values.advice})`,
  hideDiff: !values,
});

export const createFailureError = (
  { reason, values }: SnapshotFailure,
  stackStartFn: SnapshotCore['stackStartFn']
): AssertionError =>
  new AssertionError({
    message: reason,
    actual: toText(values?.actual),
    expected: toText(values?.expected),
    operator: 'snapshot',
    stackStartFn,
  });

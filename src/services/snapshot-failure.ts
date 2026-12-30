import type {
  AssertSnapshot,
  ProcessAssertionOptions,
} from '../@types/assert.js';
import type { SnapshotFailure } from '../@types/snapshot.js';
import { AssertionError } from 'node:assert';
import { serializerRegistry } from '../configs/serializers.js';

const serializerName = 'poku/snapshot';

class SnapshotText extends String {}

const printAsText = (text: string | undefined): SnapshotText | undefined => {
  if (text === undefined) return;

  serializerRegistry.set(serializerName, {
    name: serializerName,
    test: (value) => value instanceof SnapshotText,
    serialize: String,
  });

  return new SnapshotText(text);
};

export const stopPrintingAsText = (): void => {
  serializerRegistry.delete(serializerName);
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
  stackStartFn: AssertSnapshot
): AssertionError =>
  new AssertionError({
    message: reason,
    actual: printAsText(values?.actual),
    expected: printAsText(values?.expected),
    operator: 'snapshot',
    stackStartFn,
  });

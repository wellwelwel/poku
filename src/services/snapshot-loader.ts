import type { AssertSnapshot } from '../@types/assert.js';
import type { SnapshotModule } from '../@types/snapshot.js';
import { createRequire } from 'node:module';
import { peekInProcessFile } from '../configs/in-process-file.js';
import { processAssert } from './assert.js';

let takeSnapshot: AssertSnapshot | undefined;

const loadAssertion = (): AssertSnapshot => {
  const { createSnapshot }: SnapshotModule = createRequire(import.meta.url)(
    './snapshot-assertion.ts'
  );

  return createSnapshot({
    processAssert,
    peekInProcessFile,
    stackStartFn: snapshot,
  });
};

export const snapshot: AssertSnapshot = (value, name) => {
  takeSnapshot ??= loadAssertion();
  takeSnapshot(value, name);
};

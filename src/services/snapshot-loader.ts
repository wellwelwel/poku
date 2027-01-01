import type { AssertFileSnapshot, AssertSnapshot } from '../@types/assert.js';
import type { SnapshotCore } from '../@types/snapshot.js';
import { createRequire } from 'node:module';
import process from 'node:process';
import { peekInProcessFile } from '../configs/in-process-file.js';
import { GLOBAL } from '../configs/poku.js';
import { hasOnly } from '../parsers/get-arg.js';
import { serialize } from '../parsers/output.js';
import { processAssert } from './assert.js';
import { deferToCapture } from './hold-back.js';

const { argv: initialArgv, env: initialEnv } = process;

let takeSnapshot: AssertSnapshot | undefined;
let takeFileSnapshot: AssertFileSnapshot | undefined;

const createCore = (
  stackStartFn: SnapshotCore['stackStartFn']
): SnapshotCore => ({
  serialize,
  processAssert,
  deferToCapture,
  peekInProcessFile,
  GLOBAL,
  argv: initialArgv,
  env: initialEnv,
  hasOnly,
  stackStartFn,
});

const loadAssertion = (): AssertSnapshot => {
  const { createSnapshot }: typeof import('./snapshot-assertion.js') =
    createRequire(import.meta.url)('./snapshot-assertion.ts');

  return createSnapshot(createCore(snapshot));
};

const loadFileAssertion = (): AssertFileSnapshot => {
  const { createFileSnapshot }: typeof import('./file-snapshot-assertion.js') =
    createRequire(import.meta.url)('./file-snapshot-assertion.ts');

  return createFileSnapshot(createCore(fileSnapshot));
};

export const snapshot: AssertSnapshot = (value, name) => {
  takeSnapshot ??= loadAssertion();
  takeSnapshot(value, name);
};

export const fileSnapshot: AssertFileSnapshot = (text, path) => {
  takeFileSnapshot ??= loadFileAssertion();
  takeFileSnapshot(text, path);
};

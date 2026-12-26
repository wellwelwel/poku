import type { InProcessFile, OuterTests } from '../@types/in-process-file.js';
import process from 'node:process';
import { errorHoist } from './error-hoist.js';
import { retries } from './retry.js';
import { getSharedState } from './shared-state.js';

export const inProcessFiles = getSharedState<InProcessFile[]>(
  'inProcessFiles',
  []
);

export const peekInProcessFile = (): InProcessFile | undefined => {
  let index = inProcessFiles.length - 1;

  while (index >= 0 && !inProcessFiles[index].started) index--;

  return index < 0 ? undefined : inProcessFiles[index];
};

export const peekOuterTests = (): OuterTests => ({
  depth: errorHoist.depth,
  retries: retries.tracker,
  exceptionListeners: process.listeners('uncaughtException'),
  rejectionListeners: process.listeners('unhandledRejection'),
});

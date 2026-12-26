import type { InProcessFile, RunOrigin } from '../@types/in-process-file.js';
import process from 'node:process';
import { errorHoist } from './error-hoist.js';
import { GLOBAL } from './poku.js';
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

export const isLeftBehind = (callingFile?: InProcessFile): boolean =>
  callingFile !== undefined && !inProcessFiles.includes(callingFile);

export const peekRunOrigin = (callingFile?: InProcessFile): RunOrigin => ({
  callingFile,
  configs: GLOBAL.configs,
  depth: errorHoist.depth,
  exceptionListeners: process.listeners('uncaughtException'),
  rejectionListeners: process.listeners('unhandledRejection'),
});

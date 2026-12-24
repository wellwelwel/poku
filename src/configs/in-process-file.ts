import type { InProcessFile } from '../@types/in-process-file.js';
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

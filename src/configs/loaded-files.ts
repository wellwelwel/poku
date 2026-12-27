import { getSharedState } from './shared-state.js';

export const loadedFiles = getSharedState('loadedFiles', {
  count: 0,
  urls: new Set<string>(),
});

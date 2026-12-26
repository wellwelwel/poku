import type { EachConfigs } from '../@types/each.js';
import { getSharedState } from './shared-state.js';

export const createEachHook = (): EachConfigs => ({
  status: true,
  cb: undefined,
});

export const each = getSharedState<{
  before: EachConfigs;
  after: EachConfigs;
}>('each', {
  before: createEachHook(),
  after: createEachHook(),
});

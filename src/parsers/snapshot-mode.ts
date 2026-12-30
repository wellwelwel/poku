import type { SnapshotMode } from '../@types/snapshot.js';
import { argv, env } from 'node:process';

const falsyValues = ['', '0', 'false'];

const isUpdating = (): boolean =>
  env.POKU_UPDATE_SNAPSHOT === 'true' || argv.includes('--updateSnapshot');

export const getSnapshotMode = (): SnapshotMode => {
  if (isUpdating()) return 'all';

  return falsyValues.includes(env.CI ?? '') ? 'new' : 'none';
};

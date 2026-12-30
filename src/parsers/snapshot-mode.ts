import type { SnapshotCore, SnapshotMode } from '../@types/snapshot.js';

const falsyValues = ['', '0', 'false'];

const isUpdating = ({ argv, env }: SnapshotCore): boolean =>
  env.POKU_UPDATE_SNAPSHOT === 'true' || argv.includes('--updateSnapshot');

export const getSnapshotMode = (core: SnapshotCore): SnapshotMode => {
  if (isUpdating(core)) return 'all';

  return falsyValues.includes(core.env.CI ?? '') ? 'new' : 'none';
};

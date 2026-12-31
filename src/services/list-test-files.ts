import type { Configs } from '../@types/list-files.js';
import { SNAPSHOT_EXTENSION } from '../configs/snapshot-extension.js';
import { listFiles } from '../modules/helpers/list-files.js';

export const listTestFiles = async (
  targetDir: string,
  configs?: Configs
): Promise<string[]> => {
  const files = await listFiles(targetDir, configs);

  return files.filter((file) => !file.endsWith(SNAPSHOT_EXTENSION));
};

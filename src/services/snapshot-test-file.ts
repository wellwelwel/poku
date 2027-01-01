import type { InProcessFile } from '../@types/in-process-file.js';
import type { SnapshotCore } from '../@types/snapshot.js';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import { cwd } from '../configs/cwd.js';

const { readFileSync, realpathSync } = fs;

const cliPath = join('lib', 'bin', 'index.js');

const isPokuCli = (mainPath: string): boolean => {
  try {
    const path = realpathSync(mainPath);

    if (!path.endsWith(cliPath)) return false;

    const manifest = join(path, '..', '..', '..', 'package.json');

    return JSON.parse(readFileSync(manifest, 'utf8')).name === 'poku';
  } catch {
    return false;
  }
};

export const findTestPath = (
  { argv }: SnapshotCore,
  owner: InProcessFile | undefined
): string | undefined => {
  if (owner) return resolve(cwd, owner.name);

  const [, mainPath] = argv;

  if (mainPath && !isPokuCli(mainPath)) return mainPath;
};

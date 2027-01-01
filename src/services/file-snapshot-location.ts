import fs from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { cwd } from '../configs/cwd.js';

const { realpathSync } = fs;

const workingFolder = cwd.endsWith(sep) ? cwd : `${cwd}${sep}`;

const isOutside = (location: string): boolean =>
  isAbsolute(location) || location.split(sep)[0] === '..';

const followLinks = (path: string): string => {
  try {
    return realpathSync.native(path);
  } catch {
    const folder = dirname(path);

    return folder === path ? path : join(followLinks(folder), basename(path));
  }
};

export const findLocation = (path: string): string | undefined => {
  if (path.startsWith(workingFolder)) return path.slice(workingFolder.length);

  const location = relative(followLinks(cwd), followLinks(path)) || '.';

  if (!isOutside(location)) return location;
};

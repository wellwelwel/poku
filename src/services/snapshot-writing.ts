import fs from 'node:fs';
import { dirname } from 'node:path';
import { isMissing } from './snapshot-access.js';

const { mkdirSync, writeFileSync } = fs;

export const writeText = (path: string, text: string): void => {
  try {
    writeFileSync(path, text);
  } catch (error) {
    if (!isMissing(error)) throw error;

    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
};

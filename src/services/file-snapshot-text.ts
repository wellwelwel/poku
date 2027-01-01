import type { StoredText } from '../@types/snapshot.js';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import { isMissing } from './snapshot-access.js';

const { closeSync, openSync, readFileSync, readSync } = fs;

const CARRIAGE_RETURN_LINE_BREAK = /\r\n/g;
const MOST_BYTES_PER_CODE_UNIT = 3;
const SMALLEST_BUFFER = 65_536;
const LARGEST_KEPT_BUFFER = 1_048_576;

const sameText: StoredText = { isSame: true, text: undefined };
const noText: StoredText = { isSame: false, text: undefined };

let sharedBuffer = Buffer.alloc(0);

const reserveBytes = (size: number): Buffer => {
  if (sharedBuffer.length < size)
    sharedBuffer = Buffer.allocUnsafeSlow(Math.max(size, SMALLEST_BUFFER));

  return sharedBuffer;
};

export const releaseLargeBuffer = (): void => {
  if (sharedBuffer.length > LARGEST_KEPT_BUFFER) sharedBuffer = Buffer.alloc(0);
};

const hasSameBytes = (path: string, text: string): boolean => {
  const file = openSync(path, 'r');

  try {
    const bytes = reserveBytes(text.length * MOST_BYTES_PER_CODE_UNIT * 2 + 1);
    const textEnd = bytes.write(text);
    const fileEnd = textEnd + readSync(file, bytes, textEnd, textEnd + 1, 0);

    return bytes.compare(bytes, textEnd, fileEnd, 0, textEnd) === 0;
  } finally {
    closeSync(file);
  }
};

export const readStoredText = (path: string, text: string): StoredText => {
  try {
    if (hasSameBytes(path, text)) return sameText;

    const content = readFileSync(path, 'utf8');
    const stored = text.includes('\r\n')
      ? content
      : content.replace(CARRIAGE_RETURN_LINE_BREAK, '\n');

    return stored === Buffer.from(text).toString()
      ? sameText
      : { isSame: false, text: stored };
  } catch (error) {
    if (isMissing(error)) return noText;

    throw error;
  }
};

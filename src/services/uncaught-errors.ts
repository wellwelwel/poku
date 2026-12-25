import type { OuterTests } from '../@types/in-process-file.js';
import process from 'node:process';
import { errorHoist } from '../configs/error-hoist.js';
import { peekInProcessFile } from '../configs/in-process-file.js';

export const addUncaughtErrorListener = (
  listener: (error: unknown) => void
): void => {
  process.once('uncaughtException', listener);
  process.once('unhandledRejection', listener);
};

export const removeUncaughtErrorListener = (
  listener: (error: unknown) => void
): void => {
  process.removeListener('uncaughtException', listener);
  process.removeListener('unhandledRejection', listener);
};

export const peekOuterTests = (): OuterTests => ({
  depth: errorHoist.depth,
  listeners: process.listeners('uncaughtException'),
});

export const restoreOuterListener = (
  listener: (error: unknown) => void
): boolean => {
  if (!peekInProcessFile()?.outerTests.listeners.includes(listener))
    return false;

  removeUncaughtErrorListener(listener);
  addUncaughtErrorListener(listener);

  return true;
};

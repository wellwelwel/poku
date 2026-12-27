import type { UncaughtErrorListener } from '../@types/uncaught-errors.js';
import process from 'node:process';

export const addUncaughtErrorListener = (
  listener: UncaughtErrorListener
): void => {
  process.once('uncaughtException', listener);
  process.once('unhandledRejection', listener);
};

export const removeUncaughtErrorListener = (
  listener: UncaughtErrorListener
): void => {
  process.removeListener('uncaughtException', listener);
  process.removeListener('unhandledRejection', listener);
};

import process from 'node:process';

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

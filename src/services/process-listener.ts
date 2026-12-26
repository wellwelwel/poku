import process from 'node:process';

export const ensureListener = (
  event: 'beforeExit' | 'exit',
  listener: () => void
): void => {
  process.removeListener(event, listener);
  process.on(event, listener);
};

import process from 'node:process';
import { peekOriginCapture } from '../configs/assertion-capture.js';
import { reportNativeError } from './hold-back.js';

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

export const unlessCaptureIsLost =
  (record: (error: unknown) => void) =>
  (error: unknown): void => {
    if (peekOriginCapture()) record(error);
    else reportNativeError(error);
  };

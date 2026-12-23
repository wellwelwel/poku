import { exit } from 'node:process';
import { outsideCaptures } from '../../configs/assertion-capture.js';
import { GLOBAL } from '../../configs/poku.js';

export const skip = (message = 'Skipping'): never => {
  if (message) outsideCaptures(() => GLOBAL.reporter.onSkipFile({ message }));

  exit(0);
};

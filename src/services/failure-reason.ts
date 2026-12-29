import { AssertionError } from 'node:assert';
import { markAsReported } from '../configs/reported-assertions.js';
import { holdBack } from './hold-back.js';
import { log } from './write.js';

export const showAssertionReason = (error: AssertionError): void => {
  if (markAsReported(error)) log(error.stack ?? error.message);
};

export const reportFailureReason = (error: unknown): void => {
  holdBack(() => {
    if (error instanceof AssertionError) showAssertionReason(error);
    else console.error(error);
  });
};

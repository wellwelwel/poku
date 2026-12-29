import { AssertionError } from 'node:assert';

const failure = new AssertionError({ message: 'reason of a shared failure' });

export const throwSharedFailure = () => {
  throw failure;
};

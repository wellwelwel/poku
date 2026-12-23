import type { errorHoist } from '../configs/poku.js';

export type AssertionCaptureContext = {
  bind: <Receiver, Arguments extends unknown[], Result>(
    callback: (this: Receiver, ...callbackArguments: Arguments) => Result
  ) => (this: Receiver, ...callbackArguments: Arguments) => Result;
};

export type AssertionCaptureOutcome<Value> =
  | { status: 'passed'; value: Value }
  | { status: 'failed'; error: unknown };

export type AssertionCaptureResult<Value> = AssertionCaptureOutcome<Value> & {
  report: () => void;
};

export type AssertionCaptureState = {
  parent: AssertionCaptureState | undefined;
  closed: boolean;
  failures: number;
  error: unknown;
  errorHoist: typeof errorHoist;
  reports: Array<() => void>;
};

import type { Describe } from '../../@types/describe.js';
import type { It } from '../../@types/it.js';
import type { Modifier, Todo } from '../../@types/modifiers.js';
import type { AsyncTestCb, TestCb } from '../../@types/poku.js';
import { exit } from 'node:process';
import { GLOBAL } from '../../configs/poku.js';
import { checkNoOnly } from '../../parsers/callback.js';
import { hasOnly } from '../../parsers/get-arg.js';
import { format } from '../../services/format.js';
import { log } from '../../services/write.js';

export const todo = (async (
  messageOrCb: string | TestCb | AsyncTestCb,
  _cb?: TestCb | AsyncTestCb
) => {
  const message = typeof messageOrCb === 'string' ? messageOrCb : 'Planning';

  GLOBAL.reporter.onTodoModifier({ message });
}) as Todo;

export const skip = (async (
  messageOrCb: string | TestCb | AsyncTestCb,
  _cb?: TestCb | AsyncTestCb
) => {
  const message = typeof messageOrCb === 'string' ? messageOrCb : 'Skipping';

  GLOBAL.reporter.onSkipModifier({ message });
}) as Modifier;

const assertOnlyEnabled = (message: string) => {
  if (hasOnly) return;

  log(format(message).fail());
  exit(1);
};

export const createOnlyDescribe = (selectRunner: () => Describe): Modifier =>
  (async (
    messageOrCb: string | TestCb | AsyncTestCb,
    cb?: TestCb | AsyncTestCb
  ) => {
    assertOnlyEnabled("Can't run `describe.only` tests without `--only` flag");

    const noItOnly = checkNoOnly(
      typeof messageOrCb === 'function' ? messageOrCb : cb
    );

    if (noItOnly) GLOBAL.runAsOnly = true;

    const run = selectRunner();

    if (typeof messageOrCb === 'string' && cb) return run(messageOrCb, cb);
    if (typeof messageOrCb === 'function') return run(messageOrCb);
  }) as Modifier;

export const createOnlyIt = (selectRunner: () => It): Modifier =>
  (async (
    messageOrCb: string | TestCb | AsyncTestCb,
    cb?: TestCb | AsyncTestCb
  ) => {
    assertOnlyEnabled(
      "Can't run `it.only` and `test.only` tests without `--only` flag"
    );

    const run = selectRunner();

    if (typeof messageOrCb === 'string' && cb) return run(messageOrCb, cb);
    if (typeof messageOrCb === 'function') return run(messageOrCb);
  }) as Modifier;

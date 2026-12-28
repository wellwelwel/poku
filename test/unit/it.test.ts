import { each } from '../../src/configs/each.js';
import { indentation } from '../../src/configs/indentation.js';
import { GLOBAL } from '../../src/configs/poku.js';
import { assert } from '../../src/modules/essentials/assert.js';
import { it } from '../../src/modules/helpers/it.js';

const throwThrough = (functions: number): void => {
  if (functions === 1) throw new Error('native failure');

  throwThrough(functions - 1);
};

const countListeners = () =>
  process.listenerCount('uncaughtException') +
  process.listenerCount('unhandledRejection');

const catchMessage = async (run: () => unknown) => {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error) return error.message;
  }
};

const rejectWithHook = async (hook: 'before' | 'after') => {
  const { cb } = each[hook];

  each[hook].cb = () => {
    throw new Error(`${hook} hook`);
  };

  const message = await catchMessage(() => it('failing hook', () => {}));

  each[hook].cb = cb;

  return message;
};

const rejectWithReporter = async () => {
  const { onItEnd } = GLOBAL.reporter;

  GLOBAL.reporter.onItEnd = () => {
    throw new Error('reporter');
  };

  const message = await catchMessage(() => it('failing reporter', () => {}));

  GLOBAL.reporter.onItEnd = onItEnd;

  return message;
};

it('An error that comes through six functions shows what started the test', () => {
  let stack: string[] = [];

  it(() => {
    try {
      throwThrough(6);
    } catch (error) {
      if (error instanceof Error) stack = String(error.stack).split('\n');
    }
  });

  assert.match(String(stack.pop()), /it\.test\./, 'Last line of the stack');
});

it('A finished test stops listening to uncaught errors', () => {
  const listeners = countListeners();

  it(() => {});

  assert.strictEqual(countListeners(), listeners, 'Listeners');
});

it('A test with an empty title gives the indentation back', () => {
  const { itDepth } = indentation;

  it('', () => {});

  assert.strictEqual(indentation.itDepth, itDepth, 'Indentation');
});

for (const hook of ['before', 'after'] as const) {
  await it(`A failing ${hook} hook rejects and gives the indentation back`, async () => {
    const { itDepth } = indentation;
    const message = await rejectWithHook(hook);

    assert.strictEqual(message, `${hook} hook`, 'Error');
    assert.strictEqual(indentation.itDepth, itDepth, 'Indentation');
  });
}

await it('An error of the reporter rejects the test instead of failing it', async () => {
  const { exitCode } = process;
  const message = await rejectWithReporter();

  assert.strictEqual(message, 'reporter', 'Error');
  assert.strictEqual(process.exitCode, exitCode, 'Exit code');
});

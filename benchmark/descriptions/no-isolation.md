Same fixtures as **Test Runner**, but with test isolation disabled where supported (**Poku** `--isolation=none`, **Jest** `--runInBand`, **Vitest** `--no-isolate`, **Node.js** `--test-isolation=none`, **Bun** plain `bun test`). **Deno** has no per-file isolation flag, so it stays on `deno test`.

- **success:** a suite of 5 tests that will pass.
- **failure:** a suite of 5 tests that will fail.
- **balanced:** a suite of 10 tests where 5 tests will fail and 5 tests will pass.

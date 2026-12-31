Focuses solely on assertions, using each runner's own assertion API with 1 test file per runner per scenario (no file discovery involved).

- **success:** 1,000 iterations × 3 assertion types (ok, strictEqual, deepStrictEqual), all passing.
- **failure:** a suite of 3 tests, one per assertion type, all failing.
- **balanced:** a suite of 6 tests where 3 tests will fail and 3 tests will pass.

> **Note:** **Jest**, **Vitest**, **Bun**, **Deno**, and **Node.js** assertion libraries are not independently executable and require their own runtime environments. Consequently, results include the runner's startup and harness overhead in addition to assertion execution cost.

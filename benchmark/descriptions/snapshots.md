Focuses solely on snapshots, using each runner's own snapshot API with 1 test file per runner per scenario (no file discovery involved).

- **success:** 400 iterations × 3 value types (string, array, object), all passing.
- **failure:** a suite of 600 tests, 200 per value type, all failing.
- **balanced:** a suite of 600 tests where 300 tests will fail and 300 tests will pass.

> **Note:** the commands need the stored snapshots, which are written before the measurement, so writing them is not measured. As in **Assertion**, results include the runner's startup and harness overhead in addition to snapshot execution cost.

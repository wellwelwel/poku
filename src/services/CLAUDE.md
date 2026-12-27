# Runs without isolation

- With `isolation: 'none'`, runs that overlap (a `poku()` call without `await`, or several at once) and the code of a file that timed out can mix their options, failures, output, and timeout. They share one process, and the `isolation` page says so. It is a bug only when it reaches a file that awaits each of its `poku()` calls, or when a change loses a failure that `main` reports.
- When the process ends during a run without isolation, every failure that was already shown fails the run, even one that a plugin expected in its `setup`. Two kinds do not count, on purpose: the ones of the test file that ends the process with its own code, as with process isolation, and the ones that an assertion capture still holds back.

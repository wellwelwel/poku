# Runs without isolation

- With `isolation: 'none'`, runs that overlap (a `poku()` call without `await`, or several at once) and the code of a file that timed out can mix their options, failures, output, and timeout. They share one process, and the `isolation` page says so. It is a bug only when it reaches a file that awaits each of its `poku()` calls, or when a change loses a failure that `main` reports.
- When the process ends during a run without isolation, every failure that was already shown fails the run, even one that a plugin expected in its `setup`. Two kinds do not count, on purpose: the ones of the test file that ends the process with its own code, as with process isolation, except what had already failed when the file finished loading and a suite that its `retry()` has not recovered, and the ones that an assertion capture still holds back.
- With `isolation: 'none'`, a test file waits for its suites and tests without `await`. On purpose, it does not wait for a `retry()` without `await`, a nested file leaves the wait to the file that called `poku()`, and a test that never ends fails the run. Nothing guesses, from `beforeExit` or from time, that a test will never end.

# Snapshots in files of their own

- Without `--updateSnapshot`, `assert.fileSnapshot` does not keep the text of a call that matched its file, on purpose: keeping it takes more time and memory. When the path is used again, it compares with the file as it is by then, so a test that changes or removes its own stored file decides what the next call finds. With the flag, every text is kept, because a wrong guess would write over a file.
- The buffer that compares reserves the most that the text can take, on purpose: counting its bytes first is slower with large texts, and what is reserved and not written is not memory in use.

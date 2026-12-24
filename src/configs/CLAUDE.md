# Assertion Captures

- The checks of `assertionCapture.storage` before looking for a capture are intentional, in this directory and outside it, even where the lookup already handles a missing storage. They keep tests without captures from paying for captures, mostly on Bun.

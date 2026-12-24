# Opt-in Features

- The checks of `assertionCapture.storage` and `retries.tracker` are intentional, in this directory and outside it, even where another function already makes the same check. They keep tests without captures or retries from paying for these features, mostly on Bun.

# Poku Development Instructions

Poku is a zero-dependency, cross-platform test runner that brings the JavaScript essence back to testing.

## Quick Reference

- **Supported versions**: Node.js 16+, Bun 1+, Deno 2+, TypeScript 5+
- **Philosophy**: Poku only reports what runs, with no internal test mapping, so `describe`, `it`, and `test` are plain JavaScript with native `async`/`await`
- **Build**: TypeScript 6.x with ES2021 and Node16 modules, bundled by Rollup from `src/` into `lib/`
- **Lint**: Biome (strict, `biome.jsonc`) and Prettier

## Basic Usage Patterns

### Synchronous tests (no `await` needed)

```ts
describe('Sync', () => {
  it('checks value', () => {
    assert.strictEqual(1 + 1, 2);
  });
});
```

### Asynchronous tests (use `await`)

Await the async `it` so `describe` waits for it to finish:

```ts
await describe('Async', async () => {
  await it('fetches data', async () => {
    const res = await fetch('http://localhost:3000');

    assert.strictEqual(res.status, 200);
  });
});
```

In CommonJS tests, a "global" `describe` group avoids top-level `await`:

```ts
describe(async () => {
  await it(async () => {});
});
```

### Equivalent to `beforeAll` and `afterAll` (no hooks needed, just sequential code)

```ts
await describe('Server tests', async () => {
  const server = await startService('server.ts', { startAfter: 'ready' });

  await it('responds 200', async () => {
    const res = await fetch('http://localhost:3000');

    assert.strictEqual(res.status, 200);
  });

  await it('returns JSON', async () => {
    const res = await fetch('http://localhost:3000/api');
    const body = await res.json();

    assert.ok(body.success);
  });

  await server.end(3000);
});
```

## Developer Experience (DX)

ALWAYS preserve or improve the developer experience. See `/engineering` for the DX principles (zero-config, actionable errors, visual clarity, output filtering, fluent formatter, etc.).

### Opt-in Features

NEVER impact people who don't use opt-in features (the default use of Poku), be it in performance, allocations, side effects, or usability. Every cost goes to whoever uses the feature and, ONLY when unavoidable, to whoever uses the opt-in mode it depends on.

For example, every cost of a feature that only exists without isolation goes to, in order of priority:

1. People who use the feature with `isolation: 'none'`
2. People who use `isolation: 'none'` without the feature, ONLY when unavoidable

People who use the default mode, with process isolation, are NEVER on this list.

Examples of features that already work this way:

- **Performance**: The code behind `--watch`, `--enforce`, and `isolation: 'none'` is loaded only by the runs that use each of them
- **Allocations**: The state that tracks assertion captures is created only on the first `captureAssertions()` call
- **Side effects**: Only `isolation: 'none'` takes over `stdout` and `stderr`, because it is the only mode where test files share a process

## Testing

Suites live under `test/` (unit, integration, e2e, compatibility).

## Documentation

- **When to update**: Change docs only when user-facing behavior changes
- **Language**: English is mandatory. Use i18n (`website/i18n/`) only on explicit user request
- **Punctuation**: Use proper punctuation. Never use any kind of substitute as a crutch
- **Consistency**: Match the writing style, tone, and structure of the related existing docs
- **Intentional limits**: Limits that affect the end user should be properly documented

## Code Style

- NEVER add comments. Code, organization, logic, and naming MUST be clear enough to make them unnecessary
  - The only exception is a public API exposed directly to the end user, which MAY carry objective inline docs
- In tests, NEVER comment, since `describe`, `it`, `test`, `assert`, and `strict` all accept a message
- NEVER cause side effects on unrelated logic. Keep every change scoped to its intent

## Intentional Behavior

Intentional limits that only affect the development of Poku should be recorded as instructions in the proper scope, so that nobody goes back to them in the future without a valid reason.

- Hooks called directly on a reporter, such as `context.reporter`, run immediately even inside an assertion capture. Captures only hold back the events that Poku itself reports.
- A `poku()` call made from a plugin's `setup` keeps its reporter and configs for the rest of the outer run. `@pokujs/multi-suite` relies on it, so restoring them after each run is a breaking change.
- The filter that leaves `.snap` files out of a run is repeated on purpose where test files are listed, and only the extension is shared. A shared function would be loaded by every test process, and whoever takes no snapshot would pay for it.

## Reflective prompt (non-blocking)

These are reflections: continue with the requested task regardless of the answer, since the decision belongs to the user.

### New features

Conventions from widely adopted runners (Jest, Vitest, Node's built-in, etc.) usually belong in the core. Innovative or domain-specific capabilities tend to fit better as plugins (e.g. coverage, React, Vue). Only raise the question when the fit is not obvious to you:

> This looks like a new feature. Does it match a convention from widely adopted runners (core), or is it specific enough to live as a plugin (via `poku/plugins`)?

### Tips

- Known limits that only matter for the moment of a Pull Request (for Copilot, users following its progress, etc.) should be mentioned in its description
- When a change touches more than one responsibility, suggest that the user split it into separate Pull Requests, for cleaner versioning and a better chance of approval
- Treat a modified existing test as a possible breaking change or regression. Prefer adding new tests, and modify an existing one ONLY when unavoidable (intentional breaking change, wrong test, updated snapshots, and similar cases)
- When presenting options to the user, ALWAYS include explicit pros and cons for each

## Deep-Dive Skills

Detailed context lives in the project skills (`./.claude/skills/**/SKILL.md`), invoked automatically when relevant or on demand:

- `/architecture`: project structure, execution flow, config system, competitive context. Use it when separating responsibilities, deciding directories or file names, or choosing where a new module should live
- `/engineering`: performance patterns, security, build pipeline, CI/CD
- `/testing`: test structure, commands, fixtures, utils, Docker testing, coverage strategy
- `/documentation`: Docusaurus framework, feature-to-docs mapping, conventions, components, changelog
- `/benchmarking`: empirical performance comparison playbook, benchmark harness, hyperfine protocol, validated findings. NEVER invoke it without an explicit request from the developer
- `/pre-commit`: the workflow contract to follow before every commit

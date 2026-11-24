# Contributing to OCX

OCX is an independent fork of OpenCode. Contributions should preserve upstream behavior and keep local patches small.

## Before you start

- Read `AGENTS.md` for the monorepo style and test commands.
- Read `docs/upstream/local-patches.md` before changing an upstream file.
- Security-sensitive changes need a note in the PR describing the threat and the test that proves the mitigation.

## Development

```sh
bun install --frozen-lockfile
bun run dev:ocx             # OCX command tree in development
bun run --cwd packages/ocx test
bun run --cwd packages/cli test test/ocx-contract.test.ts
bun run check               # lint + typecheck
```

Tests run from package directories. The root test script intentionally fails; do not treat it as a suite.

## Commits and PRs

Use conventional commit-style messages: `type(scope): summary`. Valid types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`.

Do not force-push or rewrite upstream history. Keep upstream changes and OCX-owned changes in separate commits where practical.

## What we look for

- Working code and tests, not scaffolding or fake success states.
- Honest reporting of unsupported platforms and unverified capabilities.
- No telemetry, no hidden network calls, no secret values in output.
- No new dependency without a documented reason, license check and platform review.
- No claim that the permission system is a sandbox.

## Reporting security issues

See `SECURITY.md`. Do not open a public issue with exploit details.

## Code of conduct

See `CODE_OF_CONDUCT.md`.

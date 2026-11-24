# Contributing to OCX

OCX is an independent overlay project on top of a pinned OpenCode checkout. Contributions should preserve upstream behavior and keep the upstream patch surface small.

## Before you start

- Read `OWNERSHIP.md`, `GOVERNANCE.md` and `docs/upstream/local-patches.md`.
- New OCX code goes in `overlay/`.
- Existing upstream files may only be changed through a numbered patch in `patches/` and an entry in `docs/upstream/local-patches.md`.
- Security-sensitive changes need a note describing the threat and the test that proves the mitigation.

## Development

```sh
bun run upstream
bun run apply
bun install --cwd upstream --frozen-lockfile
```

Run focused checks from the applied tree:

```sh
bun run --cwd upstream/packages/ocx test
bun test --cwd upstream/packages/cli test/ocx-contract.test.ts test/ocx-tui.test.ts
bun run --cwd upstream/packages/cli typecheck
bun run --cwd upstream/packages/tui typecheck
bun run --cwd upstream lint
bun run --cwd upstream typecheck
bun run verify:separation
```

`bun run build` resets the generated upstream checkout, reapplies the overlay, installs dependencies, builds the host target and copies it to `artifacts/`. `bun run build --all` builds all six targets.

Do not edit `upstream/` by hand. It is generated and ignored.

## Commits and PRs

Use conventional commit-style messages: `type(scope): summary`. Valid types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`.

Do not force-push shared branches. Keep overlay changes and patch changes in separate commits where practical.

## What we look for

- Working code and tests, not scaffolding or fake success states.
- Honest reporting of unsupported platforms and unverified capabilities.
- No telemetry, no hidden network calls, no secret values in output.
- No new dependency without a documented reason, license check and platform review.
- No claim that the permission system is a sandbox.
- No absolute maintainer-machine paths, credentials or private logs.

## Reporting security issues

See `SECURITY.md`. Do not open a public issue with exploit details.

## Code of conduct

See `CODE_OF_CONDUCT.md`.

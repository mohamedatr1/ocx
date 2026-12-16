> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS (9/9); hosted six-target build `46520462724` PASS; local artifacts project-key signed. Physical Android, human corpus, independent review, public signing ownership and real vendor remain blocked. Historical statements below are retained.

# Upstream maintainability report

Date: 2026-11-28

## Structure

- Upstream is pinned at `6f0514052a3c859894ad01bb14cc14dda1e44b96` (`v2.4.1`).
- OCX-owned services live in `overlay/packages/ocx`; CLI/TUI adapters in
  `overlay/packages/cli`; upstream changes are patch files.
- Current patch count: **22**, documented in `docs/upstream/local-patches.md`.
- `bun run apply` resets the pinned checkout, copies overlay files, applies patches
  in order and verifies identity.
- `bun run check` enforces separation, imports, patch ownership and identity.

## Ownership risks

- CLI/TUI integration still patches upstream internal files (`index.ts`,
  `app.tsx`, plugin context/build script). Patch 0022 is a build fallback, not a
  product feature.
- `overlay/packages/ocx` must not import CLI/server/core internals; the import gate
  enforces the current boundary.
- Upstream updates require re-reading patch contexts and rerunning the contract/
  TUI tests; a clean apply is not proof of behavioral compatibility.

## Verification

- 27-patch ownership check passes.
- Clean overlay apply and six-target build were performed.
- Full acceptance passes on the current source (Android skipped locally; Android companion PASS in hosted CI).

## Recommended next steps

- Reduce CLI index registrations through a supported handler-injection API when
  upstream exposes one.
- Add a patch-conflict fixture that proves an upstream change fails loudly rather
  than silently dropping OCX behavior.
- Keep OCX adapter contracts versioned (`ports/agent.ts`) and avoid copying
  upstream session/provider implementations.

# ADR 0001: Overlay and pinned upstream boundary

## Status

Accepted.

## Context

OCX builds on OpenCode. Forking every upstream file makes security review,
upstream synchronization and release provenance unmanageable.

## Decision

- Pin upstream by commit in `upstream.lock`.
- Keep OCX behavior in `overlay/` and a small ordered patch series.
- Every patch must be listed in `scripts/verify-separation.ts` by target file.
- New OCX-only modules are overlay files; tracked upstream files are never
  silently shadowed.
- Upstream sync starts from a clean pinned checkout, applies the overlay and
  patches, then runs the contract, security and build checks.

## Consequences

Patches can break on upstream changes and must be reviewed each sync. The
boundary is explicit, reproducible and auditable.

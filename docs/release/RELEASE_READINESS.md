# OCX Release Readiness — Evolution Phase 0

- Date: 2026-11-27 (Phase 0 snapshot)
- Current source tracker: 64/69 (5 externally blocked)
- Current release source: `9fd0d32c58` (see root [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md))
- Historical host build: `86825981af`
- Canonical release document: [`../../RELEASE_READINESS.md`](../../RELEASE_READINESS.md)
- External blockers: [`../audit/BLOCKED_GATES.md`](../audit/BLOCKED_GATES.md)
- Audit: [`../OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)

## Release verdict

**Release candidate, not 1.0.0 production-ready.** Phase 0 reopened several
engineering defects that the previous “all engineering complete” count did not
capture, notably the remote command execution path and production context
symbol query. Do not publish a production release until Phase 1 blockers and the
external gates are resolved.

## Current evidence

- Current `bun run check`: pass; 22-patch ownership and identity (Phase 0 snapshot said 19).
- `bun run acceptance`: pass in the current tree; Android skipped when Gradle is
  absent.
- TUI tests: 444 pass.
- License audit: 18 allowed, no review/missing.
- Host build: `86825981af`.
- Real cold index: 8,778 files, 339 s, 1.2 GiB peak on a loaded host.

## Release blockers

1. Remote command scope can reach host shell execution (security).
2. Production context silently drops symbol evidence; cache invalidation/root
   normalization unverified.
3. Watch mode misses tracked deletions; benchmark pollutes user index data.
4. Native-mode isolation/branding docs and behavior are inconsistent.
5. Performance baseline is far from target; resource bounds are missing.
6. Hosted CI evidence, physical Android/cellular, human voice corpus, and
   independent security/speech review remain externally blocked.

## Conditions for a production claim

- Phase 1 security/correctness tests green.
- Performance and resource targets measured on an isolated host.
- Reproducible build, checksums, SBOM, dependency audit and migration notes.
- Hosted CI for the exact release commit.
- External evidence and independent review recorded.

The root release document remains authoritative for artifact hashes and the
published `1.0.0-rc.1` context.

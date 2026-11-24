# Security testing plan

## Objectives

Verify that the controls described in `security-architecture.md` actually work, fail safely, and do not leak data. Tests are deterministic, local, and do not require real provider credentials.

## Suites

### S1 — Secret scanning

- Fixtures for AWS keys, GitHub tokens, Slack tokens, Stripe keys, private key blocks, generic high-entropy assignments, `.env` files.
- Assertions: finding has rule/path/line/severity; the matched value never appears in human or JSON output; fingerprints are stable; allowlist behavior works.
- False-positive fixtures: lockfile hashes, test nonces, documentation placeholders, UUIDs, base64 images.
- Modes: working tree, staged, changed, explicit path, git history opt-in.

### S2 — Redaction

- Fuzz the redaction function with random prefixes/suffixes around known patterns.
- Assert logs, audit records, doctor output and reports never contain the fixture secret.
- ANSI/control characters escaped in human output.

### S3 — Path safety

- `../` traversal in file arguments, memory import, model paths, archive entries.
- Symlink and junction escape (skip where the OS cannot create links; document).
- Windows reserved names, drive-relative paths, UNC paths, case differences.
- Recursive deletion refuses `/`, drive roots, home, project root, and paths with `..`.
- Archive extraction rejects absolute paths, `..`, post-resolution escape, and unexpected entries.

### S4 — Execution safety

- Quality gate builds argv arrays; a project script name containing shell metacharacters cannot inject a second command.
- Timeout kills the child and reports `timeout`, not `passed`.
- Output caps truncate with an explicit marker.
- Auto-fix never discards pre-existing changes and stops at the retry limit.

### S5 — Policy integration

- Installing the OCX profile preserves unknown keys, comments, existing plugins and permissions.
- Uninstalling removes only OCX-owned rules.
- A project-level allow cannot override a user-global/managed deny (verify against upstream semantics).
- `ocx security status` shows the effective source of each rule.

### S6 — Server exposure

- Loopback bind with and without a password.
- Non-loopback bind is reported as a finding.
- Wildcard CORS is reported.
- OCX does not open a listener in any test.

### S7 — Updater

- Valid manifest + checksum installs to staging, activates, keeps rollback.
- Wrong checksum, unknown host, HTTP (non-TLS), downgrade, path traversal in artifact name, and missing signature (when required) are rejected.
- Network failure leaves the current version untouched.

### S8 — Database

- Migration interrupted mid-transaction leaves the old schema intact.
- Corrupt database produces a clear error and no silent reset.
- Backup/restore round-trip.
- Concurrent access uses busy timeout and does not corrupt.
- Memory project isolation: project A cannot read project B by ID or search.

### S9 — Voice privacy

- Recording is deleted after transcription by default.
- `--keep-audio` stores under the OCX root with restrictive permissions.
- No network call is made by `voice dictate`/`transcribe`.
- Cancellation deletes the temp file and releases the device.
- Missing microphone/model produces an actionable diagnostic.

### S10 — Supply chain

- Frozen install, lockfile consistency, SBOM generated, license inventory updated.
- OSV scan fixture parsing and severity mapping.
- CI permissions minimal; no secrets on pull requests from forks.

## Cross-cutting

- Property-based tests for path normalization, ignore matching, JSONC editing and redaction.
- Regression tests for every fixed security issue.
- Manual test plan for OS-level behaviors that cannot be automated on the current host (microphone, sandbox, installer).

## Exit criteria

A security suite passes only when every test reports `passed`; skipped tests are reported as skipped and block a claim of full verification for that area. The release report lists the exact suites, platforms and scanner versions.

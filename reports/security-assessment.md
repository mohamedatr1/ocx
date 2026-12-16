> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS (9/9); hosted six-target build `46520462724` PASS; local artifacts project-key signed. Physical Android, human corpus, independent review, public signing ownership and real vendor remain blocked. Historical statements below are retained.

> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Security assessment

## Controls implemented

- Central redaction; no secret values in human/JSON output or audit logs.
- Secret scanning with high-confidence provider patterns, generic credential patterns and reference-value filtering. Repository-controlled `.ocxsecretignore` files are ignored for CI safety; reviewed exceptions come from a user-owned file selected by `OCX_SECRET_ALLOWLIST` or the OCX config directory.
- Dependency inventory from lockfiles; optional OSV query with only package names/versions.
- Optional conservative OpenCode policy profile with backup, additive install, exact removal and effective-policy display.
- Path containment, symlink skipping, validated recursive deletion, atomic config writes, private permissions for databases/backups/temporary audio/transcripts, and ownership/symlink checks on shared temporary directories.
- Project command execution via argv arrays, timeouts and output caps; no shell interpolation.
- Local audit log with rotation and restrictive permissions.
- Sandbox capability status without overclaiming; server exposure inspection; the optional remote companion adds listeners only after explicit start.
- Update manifest validation (HTTPS, strict semver, matching channel, same-host artifacts, SHA-256, size, executable magic, optional Ed25519), redirect rejection, streamed download cap, staged activation and rollback.
- Voice engine archives are hash-pinned, host-allowlisted, checked for traversal and link entries before extraction, extracted into private staging and checked again.
- No telemetry; voice/index/memory local by default.

## Reviews and scans performed on the build host

- Two independent read-only agent reviews: one security review of the security-sensitive paths and one release-gate review of the claims and architecture. Confirmed findings included an argument-injection path in `upstream.lock`, a repository-controlled secret-scan allowlist bypass, unsigned-by-default update reporting, unbounded update buffering, shared temporary-directory trust and archive link handling. Those issues were fixed and covered by tests where practical.
- Secret scan of the repository: without an allowlist, 13,180 files were scanned and 24 findings were reported, all in synthetic upstream test fixtures. With the reviewed local allowlist selected explicitly via `OCX_SECRET_ALLOWLIST`, 8,608 files were scanned, 4,579 were allowlisted and 0 findings remained. The repository file is not read automatically.
- Full repository audit: 8,608 non-allowlisted files scanned with no truncation; no secret findings and no offline dependency findings.
- Fixture scan: detected the planted environment secret in `.env`, redacted the value and exited 1.
- Dependency inventory: parsed `bun.lock`; a live OSV query covered 2,058 packages and returned 59 findings (25 high, 29 medium, 5 low, 0 critical). After triage, the only conditional high finding is zod 3.25.76 in the optional GitLab provider; all other high findings are in dev/desktop/site tooling not shipped by the CLI. Fast-uri, hono and node-server findings were remediated with overrides. See `reports/vulnerability-findings.md`.
- Live local HTTPS updater: manifest check, artifact SHA-256 staging, Windows scheduled swap and rollback verified against a test executable with an unsigned test manifest. The packaging script now emits a signed update manifest when `OCX_RELEASE_BASE_URL` and a signing key are provided.
- Bounded fuzz suite: 4 deterministic tests, 2,000 random cases over WAV, JSONC, update manifests and language codes; all pass with only expected `OcxError` failures.
- Gitleaks `8.21.2`: 0 leaks in `overlay/` and `scripts/`.
- Semgrep `1.187.0` with `p/typescript`: 0 findings in the OCX source.
- Trivy `0.76.2`: upstream lockfile vulnerability scan returned 35 findings (15 high, 17 medium, 3 low, 0 critical) in `undici` and `sharp` entries already triaged as non-shipped or development/site tooling.
- Signed release artifacts: Ed25519 `SHA256SUMS.sig` over six artifacts verified. A signed local HTTPS update manifest was accepted with `signatureVerified: true`.
- No container/sandbox execution and no third-party penetration test.

## Open risks

See `docs/security/risk-register.md`. Key items: no OS-level sandbox on Windows; five cross-target artifacts were built but not executed; the release key is project-local and no public update channel is published; the OpenCode policy rule vocabulary is shape-tested but not integration-tested against a real runtime; heuristic index; no proof of absence of vulnerabilities.

## Conclusion

No unresolved confirmed vulnerability remains from the issues raised by the independent reviews in the tested configuration. This is not a statement that OCX has no vulnerabilities. Native cross-platform execution, an external human security/license audit, a publicly trusted signing identity and written acceptance of the remaining OSV findings are still required before a production release.

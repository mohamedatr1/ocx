# Reports

> **Historical directory — not the current 1.0.0 release record.** Files in this directory are retained engineering, audit and validation evidence. Current release evidence lives at the repository root and under `docs/engineering/` (see below).

## Current 1.0.0 release evidence

- [`../RELEASE_READINESS.md`](../RELEASE_READINESS.md) — current release readiness, scope and evidence.
- [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) — published signed six-target archives, manifests, checksums/signature, public key and SBOM.
- [`../REMOTE_RELEASE_READINESS.md`](../REMOTE_RELEASE_READINESS.md) — OCX Remote 1.0.0 readiness.
- [`../docs/engineering/OCX_FINAL_PRODUCTION_REPORT.md`](../docs/engineering/OCX_FINAL_PRODUCTION_REPORT.md) — final production report.
- [`../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md`](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md) — production acceptance table.
- [`../docs/engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md`](../docs/engineering/OCX_PRODUCTION_CLOSURE_REGISTER.md) — closure register and explicit scope boundaries.
- [`../docs/engineering/OCX_SECURITY_ACCEPTANCE.md`](../docs/engineering/OCX_SECURITY_ACCEPTANCE.md) — security acceptance.
- [`../docs/remote/PHYSICAL_VALIDATION.md`](../docs/remote/PHYSICAL_VALIDATION.md) — owner physical Android, cellular and real-voice validation.
- [`../REMOTE_SECURITY_AUDIT.md`](../REMOTE_SECURITY_AUDIT.md) — independent internal security review and remediation.
- [`external-validation.json`](external-validation.json) — regenerated 2026-12-16 (`ready-owner-actions`).
- [`vulnerability-findings.md`](vulnerability-findings.md) — updated 2026-12-16: 0 critical (53 high, 46 medium, 5 low).
- [`dependency-license-report.md`](dependency-license-report.md) — updated 2026-12-16: 1.0.0 license classification (engineering review, not legal advice).

## Historical records (not current 1.0.0)

Every other Markdown report in this directory starts with a `Historical record` banner and is retained engineering/audit evidence from an earlier milestone.

### OCX 0.1.0 baseline

`test-results.md` (121 tests, build `52855ba`), `performance-results.md`, `platform-validation.md`, `release-validation.md`, `standalone-validation.md`, `production-completion-report.md`, `session-final-report.md`, `final-summary.md`, `feature-completion-matrix.md`, `real-repo-benchmark.md`, `context-quality-baseline.md`, `capability-matrix.md`, `clean-worktree-acceptance.md`, `router-policy.md`, `workflow-cli-smoke.md`, `architecture-summary.md`, `upstream-diff-review.md`.

### 1.0.0-rc.1 / pre-1.0 hardening (2026-11-27 through 2026-12-04)

`FINAL_REPORT.md`, `ACCEPTANCE_RESULTS.md`, `ANDROID_VALIDATION_REPORT.md`, `VOICE_VALIDATION_REPORT.md`, `POST_RC_BASELINE.md`, `POST_RC_STABILIZATION_REPORT.md`, `POST_STABILIZATION_ENGINEERING_REPORT.md`, `UPDATED_MASTER_TRACKER.md`, `RELEASE_PROVENANCE_REPORT.md`, `RELEASE_TRUST_REPORT.md`, `security-assessment.md`, `compatibility-results.md`, `external-validation.json` predecessor files, and the accessibility, agent interoperability, controlled-performance, dependency, index, memory, profiling, reliability, security-hardening, SQLite and workflow reports in this directory. Machine evidence JSON files (`release-provenance.json`, `hosted-ci.json`, `hosted-release.json`, etc.) are historical snapshots from the same cycle unless explicitly updated for 1.0.0.

No report supersedes the root `RELEASE_READINESS.md` or the current evidence documents listed above. No report is a guarantee against defects; known limitations and non-claims are recorded in the current closure register.

# OCX Release Readiness

- Date: 2026-11-30
- Candidate: `1.0.0-rc.1` / OpenCode `2.4.1`
- Artifact build: `3a8f62c081`
- Exact acceptance: `c58279075c1374b95ca621346fae5e74229ec2f3`
- Tests: 267 pass / 0 fail, 1,771 assertions
- Host SHA-256: `c94de7d41f98e69f576c7395d7b4e5fedd30bc051cad836e75a588329fa3ba03`
- Final status: **INTERNAL VALIDATION READY — not production ready**

Canonical documents: root [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md),
[`OCX_FINAL_REVIEW.md`](../engineering/OCX_FINAL_REVIEW.md), and
[`reports/FINAL_REPORT.md`](../../reports/FINAL_REPORT.md).

## Verified

- Six local artifacts rebuilt and identity-verified against `3a8f62c081`; signed
  with the project-local Ed25519 key.
- Hosted CI run `46527195985`: 9/9 jobs at `4b9aaacf19`, including native
  Linux/macOS/Windows x64/ARM64 tests and the Android companion.
- Hosted release run `46520462724`: all six target builds and verify PASS.
- Per-artifact bundled graph and SBOM dependency links exist.
- OCX engine/session/service namespace is separate from OpenCode
  (`service-ocx.json`, distinct port); see `docs/OCX_ISOLATION.md`.
- Full acceptance PASS on clean `c58279075c`; Android skipped locally but the
  Android companion passes in hosted CI.

## External blockers

- physical Android/cellular validation;
- human multilingual/code-switch corpus with independent scoring;
- independent security/accessibility/license review;
- public signing-key owner and revocation/rotation process (hosted assembly also
  lacks the repository signing secret);
- real external production agent endpoint.

Android release APK/AAB were rebuilt from source and v2-verified; physical-device
validation remains blocked. No production claim is made.

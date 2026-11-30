# OCX Release Readiness

- Date: 2026-11-30
- Candidate: `1.0.0-rc.1` / OpenCode `2.4.1`
- Artifact build: `a08e1b0a38`
- Exact acceptance: `27bff7986727bcae21f1a60025d1954b53300f27`
- Tests: 263 pass / 0 fail, 1,766 assertions
- Final status: **INTERNAL VALIDATION READY — not production ready**

Canonical documents: root [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md),
[`OCX_FINAL_REVIEW.md`](../engineering/OCX_FINAL_REVIEW.md), and
[`reports/FINAL_REPORT.md`](../../reports/FINAL_REPORT.md).

## Verified

- Six artifacts rebuilt and identity-verified against `a08e1b0a38`.
- Host SHA-256: `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`.
- Per-artifact bundled graph and SBOM dependency links exist.
- OCX engine/session/service namespace is separate from OpenCode
  (`service-ocx.json`, distinct port); see `docs/OCX_ISOLATION.md`.
- Full acceptance PASS on clean `27bff798`; Android SKIPPED.

## External blockers

- hosted CI run/logs for the exact source;
- physical Android/cellular validation;
- human multilingual/code-switch corpus with independent scoring;
- independent security/accessibility/license review;
- public signing-key owner and revocation/rotation process;
- real external production agent endpoint.

Android artifacts remain reused from the prior pipeline. No production claim is
made.

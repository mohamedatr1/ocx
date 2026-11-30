# OCX Release Readiness

Date: 2026-11-30  
Candidate: `1.0.0-rc.1`  
Verdict: **INTERNAL VALIDATION ONLY — not production ready**

## Current evidence

- Exact Phase 14 acceptance: `c58279075c`, 267 pass / 0 fail.
- Artifact build: `3a8f62c081`, six targets identity-verified.
- Worktree includes a post-artifact DNS-pinning security change; the artifact
  must be rebuilt and accepted before any release promotion.
- Runtime isolation from OpenCode is implemented and smoke-tested.
- Current local artifact is unsigned; no public key owner/revocation process.
- SBOM/bundled graph exists; four bundled license unknowns remain.
- Android artifacts are reused, not rebuilt from source.
- External validation gate: **BLOCKED**.

## Required before promotion

1. Rebuild/verify all six artifacts from the final source.
2. Hosted CI on exact source with retained logs.
3. OS sandbox and race-free Windows filesystem boundary, or narrow supported
   scope with explicit exclusion.
4. Independent security/accessibility/license review.
5. Public signing-key ownership/rotation/revocation.
6. Android rebuild or explicit exclusion.
7. Human multilingual voice corpus and physical Android/cellular validation.
8. Real external agent validation or explicit preview status.

No production or release-candidate promotion is authorized.

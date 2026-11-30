# OCX Release Readiness

Date: 2026-11-30  
Candidate: `1.0.0-rc.1`  
Verdict: **INTERNAL VALIDATION ONLY — not production ready**

## Current evidence

- Exact acceptance: `251b3d9a40`, 270 pass / 0 fail, 1,792 assertions.
- Artifact build: `251b3d9a40`, six targets identity-verified.
- Artifact worktree is docs-only after the accepted code commit; `verify:release` passes against the current source.
- Runtime isolation from OpenCode is implemented and smoke-tested.
- Local artifact is signed with the project-local Ed25519 key; no public key owner/revocation process.
- SBOM/bundled graph exists; four bundled license unknowns remain.
- Android release APK/AAB were rebuilt and v2-verified; Android unit tests pass in hosted CI.
- External validation gate: **BLOCKED**.

## Required before promotion

1. Keep `verify:release` green for the final source.
2. OS sandbox and race-free Windows filesystem boundary, or explicitly narrow
   supported scope.
3. Independent security/accessibility/license review.
4. Public signing-key ownership/rotation/revocation.
5. Physical Android/cellular validation.
6. Human multilingual voice corpus.
7. Real external agent validation or explicit preview status.

Hosted CI is green (`46527195985`); hosted release built all six targets (`46520462724`). No production promotion is authorized.

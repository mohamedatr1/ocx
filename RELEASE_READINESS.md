# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current candidate:** `1.0.0-rc.1`  
**Artifact build:** `251b3d9a40`  
**Exact acceptance HEAD:** `251b3d9a402b28a8de57f149b0977e085b65dfad`  
**Final status:** **INTERNAL VALIDATION READY — NOT PRODUCTION READY**

## Verified locally

- OCX unit suite: **270 pass / 0 fail**, 1,792 assertions.
- `bun run acceptance`: PASS at clean `251b3d9a40`; Android SKIPPED.
- `bun run check`: PASS; 27 patches owned; identity checks pass.
- Six targets rebuilt from `251b3d9a40`; `verify:release` passes.
- Host artifact SHA-256:
  `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`.
- Per-artifact build metafiles, bundled graph and SBOM dependency links exist.
- OCX runtime is isolated from OpenCode: separate engine data/sessions, config,
  state, `service-ocx.json` and derived service port. Old sessions are not
  migrated or deleted.

Evidence: `reports/FINAL_REPORT.md`,
`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`,
`docs/OCX_ISOLATION.md`, `reports/release-provenance.json`.

## External blockers

`reports/external-validation.json` reports **blocked**:

1. physical Android device + cellular SIM;
2. human English/French/Algerian-Arabic/code-switch corpus with consent and
   independent scoring;
3. independent security, accessibility and license review;
4. public signing-key owner plus rotation/revocation process;
5. real external production agent endpoint/credentials.

Android APK/AAB were rebuilt from the current source tree and the APK v2 signature was verified. Physical-device/cellular validation remains blocked.

## Claim boundary

No production readiness, independent review, physical Android,
human-voice, OS-sandbox or external-vendor claim is made. `1.0.0-rc.1` remains a
release candidate; final `1.0.0` requires the external gates above. Hosted CI is green via GitHub Actions run `46527195985` (9/9 jobs). The hosted release workflow built all six targets and passed verify (run `46520462724`); its assembly/signing job is blocked by the absent owner-controlled signing secret.

Full details: `docs/engineering/OCX_FINAL_REVIEW.md`.

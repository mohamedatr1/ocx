# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current candidate:** `1.0.0-rc.1`  
**Artifact build:** `7a12c49072`  
**Exact acceptance HEAD:** `d0cdb6c5b01f3bb1398f18eb70f68d5fd9f2f5c4`  
**Final status:** **INTERNAL VALIDATION READY — NOT PRODUCTION READY**

## Verified locally

- OCX unit suite: **267 pass / 0 fail**, 1,771 assertions.
- `bun run acceptance`: PASS at clean `d0cdb6c5`; Android SKIPPED.
- `bun run check`: PASS; 27 patches owned; identity checks pass.
- Six targets rebuilt from `7a12c49072`; `verify:release` passes.
- Host artifact SHA-256:
  `584b353cbf51e8da24d80b07ec0a5e2b6dfa48a70cbb203b34cef0bef91d4e97`.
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
release candidate; final `1.0.0` requires the external gates above. Hosted CI is green via GitHub Actions run `46516672037` (9/9 jobs). The hosted release workflow built all six targets and passed verify (run `46520462724`); its assembly/signing job is blocked by the absent owner-controlled signing secret.

Full details: `docs/engineering/OCX_FINAL_REVIEW.md`.

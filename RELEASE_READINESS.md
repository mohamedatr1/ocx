# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current candidate:** `1.0.0-rc.1`  
**Artifact build:** `3a8f62c081`  
**Exact acceptance HEAD:** `c58279075c1374b95ca621346fae5e74229ec2f3`  
**Final status:** **INTERNAL VALIDATION READY — NOT PRODUCTION READY**

## Verified locally

- OCX unit suite: **267 pass / 0 fail**, 1,771 assertions.
- `bun run acceptance`: PASS at clean `c58279075c`; Android SKIPPED.
- `bun run check`: PASS; 27 patches owned; identity checks pass.
- Six targets rebuilt from `3a8f62c081`; `verify:release` passes.
- Host artifact SHA-256:
  `c94de7d41f98e69f576c7395d7b4e5fedd30bc051cad836e75a588329fa3ba03`.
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

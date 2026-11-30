# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current candidate:** `1.0.0-rc.1`  
**Artifact build:** `a08e1b0a38`  
**Exact acceptance HEAD:** `27bff7986727bcae21f1a60025d1954b53300f27`  
**Final status:** **INTERNAL VALIDATION READY — NOT PRODUCTION READY**

## Verified locally

- OCX unit suite: **263 pass / 0 fail**, 1,766 assertions.
- `bun run acceptance`: PASS at clean `27bff798`; Android SKIPPED.
- `bun run check`: PASS; 27 patches owned; identity checks pass.
- Six targets rebuilt from `a08e1b0a38`; `verify:release` passes.
- Host artifact SHA-256:
  `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`.
- Per-artifact build metafiles, bundled graph and SBOM dependency links exist.
- OCX runtime is isolated from OpenCode: separate engine data/sessions, config,
  state, `service-ocx.json` and derived service port. Old sessions are not
  migrated or deleted.

Evidence: `reports/FINAL_REPORT.md`,
`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`,
`docs/OCX_ISOLATION.md`, `reports/release-provenance.json`.

## External blockers

`reports/external-validation.json` reports **blocked**:

1. hosted CI/runner logs for the exact commit;
2. physical Android device + cellular SIM;
3. human English/French/Algerian-Arabic/code-switch corpus with consent and
   independent scoring;
4. independent security, accessibility and license review;
5. public signing-key owner plus rotation/revocation process;
6. real external production agent endpoint/credentials.

Android APK/AAB artifacts remain **reused** from the prior pipeline, not rebuilt
from this source.

## Claim boundary

No production readiness, hosted CI, independent review, physical Android,
human-voice, OS-sandbox or external-vendor claim is made. `1.0.0-rc.1` remains a
release candidate; final `1.0.0` requires the external gates above.

Full details: `docs/engineering/OCX_FINAL_REVIEW.md`.

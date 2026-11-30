# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current candidate:** `1.0.0-rc.1`  
**Artifact build:** `ee957e7dd0`  
**Exact acceptance HEAD:** `ee957e7dd01767a05e972aefcfd20e6c507cc070`  
**Final status:** **INTERNAL VALIDATION READY — NOT PRODUCTION READY**

## Verified locally

- OCX unit suite: **264 pass / 0 fail**, 1,767 assertions.
- `bun run acceptance`: PASS at clean `ee957e7d`; Android SKIPPED.
- `bun run check`: PASS; 27 patches owned; identity checks pass.
- Six targets rebuilt from `ee957e7dd0`; `verify:release` passes.
- Host artifact SHA-256:
  `8282ade819f073f1e158c364f885b877625c4f075e0a4a8f2ce4e5461aa547d7`.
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

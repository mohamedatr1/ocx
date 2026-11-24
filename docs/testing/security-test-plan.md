# Security test plan

The detailed plan is maintained in [`../security/security-testing.md`](../security/security-testing.md). This page records the suites and their current status.

| Suite | Status on build host |
| --- | --- |
| S1 secret scanning | implemented; unit tests + fixture CLI scan |
| S2 redaction | implemented; unit tests |
| S3 path safety | implemented; containment/safe-remove tests; symlink escape not executable without symlink privilege |
| S4 execution safety | implemented; argv, timeout, skipped-executable tests |
| S5 policy integration | implemented; fake OpenCode config install/uninstall tests; real config not modified |
| S6 server exposure | implemented; static check smoke; live listener parsing not exercised |
| S7 updater | manifest validation/signature/hash/path tests; live download/rollback not exercised (no channel) |
| S8 database | migrations/integrity smoke; interrupted migration/corruption manual |
| S9 voice privacy | WAV/model/cleanup unit paths; real microphone/engine manual |
| S10 supply chain | lockfile inventory, SBOM packaging, dependency register; OSV live query manual |

A skipped suite is not a pass. Release gating requires the manual/CI items to be completed on the target platform.

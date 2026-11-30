> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Release and Distribution Audit

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## What exists

- Six target builds (win32 x64/arm64, darwin x64/arm64, linux x64/arm64).
- `SHA256SUMS`, `release-manifest.json`, `sbom.cdx.json`, optional Ed25519
  signature and update manifest.
- Installers/uninstallers for PowerShell/shell; install checksums; uninstall
  preserves user data by default.
- Updater: HTTPS-only, no redirects, strict semver/channel, same-host artifact,
  size cap, SHA-256, magic check, staging, backup and rollback.
- Android signed APK/AAB with versionCode 3 and SHA-256.

## Confirmed release-evidence defects

| Defect | Evidence |
| --- | --- |
| Current binary is not the recorded artifact | `ocx version --json` reports build `dev-usage`; current binary SHA-256 `0052f80a...` |
| Checksums stale | `artifacts/SHA256SUMS` records win32-x64 `e75b3a92...` |
| Manifest stale | `release-manifest.json` buildCommit `2d5d376`, generated 2026-11-26; HEAD `913ae17` |
| Reproducibility unproven | `RELEASING.md` explicitly says byte-for-byte rebuild is not verified; a prior rebuild had a different hash |
| Trust is project-local | Ed25519 key is local; no public revocation/trust channel; external review blocked |
| Platform execution partial | Host Windows + Android emulator evidence; macOS/Linux/ARM native execution and cellular Android are blocked/unverified |

## Distribution assessment

The updater is one of the better-engineered areas: it fails closed on malformed
manifest/hash/size/host/redirect and retains a rollback copy. The main problem is
**evidence provenance**: the published-looking artifacts in `artifacts/` do not
correspond to the audited source/binary. A user cannot verify the supplied hash
against the file they receive unless the files are regenerated together.

## Recommendations

1. Define a release identity: source commit, dirty digest, build tool versions,
   target, binary hash, manifest/signature hash, timestamp.
2. Build from a clean checkout of the audited tag; regenerate all artifacts and
   metadata in one pipeline; never reuse an old checksum.
3. Add a gate that `ocx version --json.build` equals the manifest `buildCommit`
   and each artifact hash equals its manifest/SHA entry.
4. Prove updater recovery with simulated crash/power-loss on Windows and Unix.
5. Keep the public trust gate blocked until an independent key owner/reviewer
   exists; do not describe the current key as an independent trust anchor.

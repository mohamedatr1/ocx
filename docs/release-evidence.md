# Release evidence, manifests, SBOM and rollback

## Evidence set

A release evidence directory contains:

- six host target archives and their SHA-256 checksums;
- the Android APK/AAB and `.debug` APK where applicable;
- `SHA256SUMS` and `SHA256SUMS.sig`;
- `release-manifest.json` and, when configured, `update-manifest.json`;
- the CycloneDX SBOM;
- `version.json` and the public release-signing key.

`bun run package` assembles these under `artifacts/`. The release workflow
requires signing when `OCX_RELEASE_REQUIRE_SIGNING=1` and then runs
`ocx-verify-release.ts ... --release`.

## Verification

```text
bun run check
bun run bench --runs=3 --files=1000
bun test --cwd upstream/packages/core test/ocx-egress.test.ts
bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts
OCX_REMOTE_INTEGRATION=1 bun test --cwd upstream/packages/cli test/remote-integration.test.ts
```

Android:

```text
gradle -p remote/android :app:testDebugUnitTest :app:assembleRelease
apksigner verify --print-certs artifacts/remote-*/ocx-remote-*.apk
```

Current host build: `21a7ec7726`, SHA-256
`801365c0d6057833fb723795f5c307cf4398b750750c4a7dcecde812ded19ae2`. Unsigned
or hash-mismatched artifacts are not release evidence. The public channel and
independent signing identity do not exist for this RC; the key is project-local
and must not be described as an external trust anchor.

## SBOM

`bun run package` writes a CycloneDX dependency inventory. Critical findings
block CI; the triage record is `reports/vulnerability-findings.md`. An SBOM is
not a claim that every advisory is fixed.

## Rollback

1. Stop the remote companion and host service.
2. Reinstall the previous signed host archive; retain the old `SHA256SUMS`.
3. Install the previous Android APK with the same application ID; the older
   `versionCode` cannot be installed over a newer one, so uninstall only after
   exporting needed settings.
4. Restore the previous config/index/memory backup if a schema migration was
   applied. Do not point an older binary at a newer database schema.
5. Re-run `ocx doctor`, `ocx security sandbox`, `ocx verify --json` and the
   remote health/handshake checks.
6. Re-pair devices if the server key or protocol changed.

Never auto-accept a changed release public key. A failed signature, hash or
schema check is a hard stop.

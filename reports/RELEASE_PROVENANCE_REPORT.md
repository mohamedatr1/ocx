# Release provenance report

Date: 2026-11-30  
Source/build: `a08e1b0a38` (`a08e1b0a38e95bf7343729aa4b0db78c01672863`)  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt from the same source commit with
`OCX_BUILD_COMMIT=a08e1b0a38 bun run build --all && bun run package`.
The standard Bun build path succeeded; the prior low-memory fallback was not
required for this run.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f` |
| win32-arm64 | `1b718d87caab606445617f7cadffbd46981ff9c68dd9b133ba9defc97f7cc6c2` |
| darwin-arm64 | `e14eb434d7b443b48135959a0f1479df62657552c81828898f0d29411c8203d7` |
| darwin-x64 | `d661dfb02c0474d2b0dee06e9572b2d57d8b423ae2517415177009328d9a4650` |
| linux-arm64 | `27b3a46b7a0462fbae6cbf93a65c28b1798e97466ca63206a100ee9b6abbb0eb` |
| linux-x64 | `2e07204b8779dd1dacae88e065ff45268e7fa4969d71f232aa5134097356fa62` |

`bun run verify:release` verified the six artifacts against source
`a08e1b0a38`. `artifacts/release-manifest.json` is machine-readable; local
`SHA256SUMS` is recorded. The current local build is **unsigned**; a stale signature was removed. The project-local Ed25519 public key does not make this an independently signed release.

## Supply chain

- Per-artifact `build-metafile.json` files exist.
- `artifacts/bundled-graph.json` links 316–317 bundled packages per artifact;
  64 packages have source-import evidence.
- `artifacts/sbom.cdx.json` links each artifact to bundled package purls.
- Unknown license items remain explicit (see `docs/engineering/OCX_SUPPLY_CHAIN.md`).
- Runtime invocation and vulnerability exploitability are not inferred.

## Android

APK/AAB/debug hashes remain from the prior RC pipeline. They were **reused**, not
rebuilt from this source. This is explicit in `reports/release-provenance.json`
and is not a rebuild claim.

## Trust limits

Signing is project-local, not an independent publisher identity. No hosted CI
run for `a08e1b0a38`, public key owner/revocation process, physical Android test,
human voice corpus, independent security/accessibility review, or real external
production vendor exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

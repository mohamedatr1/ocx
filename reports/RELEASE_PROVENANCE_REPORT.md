# Release provenance report

Date: 2026-11-30  
Source/build: `c776d23975` (`c776d23975017513fdb9f1d8f823e5fdbde07ebd`)  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt from the same source commit with
`OCX_BUILD_COMMIT=c776d23975 bun run build --all && bun run package`.
The standard Bun build path succeeded; the prior low-memory fallback was not
required for this run.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `8f6e6e151824524d32f30da1c2e0efff37c376db4160afccc8020a93db545148` |
| win32-arm64 | `dd8643ab44cb97f1e8582a4bc7f47b4893219ab06439288b0304280f43ab3dd3` |
| darwin-arm64 | `c0289ffc8cafb2ec930e6b1c116bc70da61ca59eb1fb8de1b7c167b71e50cdf1` |
| darwin-x64 | `9586ba619e10c2a4d3a0c89ed90d4244d512db9d1f93f6d20a9648474f7b9790` |
| linux-arm64 | `81013c6ef0a47351b2e77c3319e4c2cdaa5ff8493c3b9d9a493a837af8745c05` |
| linux-x64 | `807534109d02f66d89e71649adb95f66be536919f5ab3cf9e81f836b1ad82005` |

`bun run verify:release` verified the six artifacts against source
`c776d23975`. `artifacts/release-manifest.json` is machine-readable; local
`SHA256SUMS`/signature and project-local Ed25519 key are recorded.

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
run for `c776d23975`, public key owner/revocation process, physical Android test,
human voice corpus, independent security/accessibility review, or real external
production vendor exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

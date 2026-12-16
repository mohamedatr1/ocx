# Release provenance report

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-30  
Build: `251b3d9a40`  
Exact acceptance: `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt sequentially from the same source commit with
`OCX_BUILD_COMMIT=251b3d9a40 bun run build --target=<target>` and
`bun run package`. The per-target build path succeeded.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68` |
| win32-arm64 | `ebc04ce6edba7c4f6688424549d0f930adc7a129831c3e9556e555315c1d8e89` |
| darwin-arm64 | `06065c409bdca624d0dde6b27afbd659d5ad22049919f1d935177cf83f4435ff` |
| darwin-x64 | `e1440fce4550c7196ec88c9f065d54feede27ef1b7360dfc8e960b0439e91209` |
| linux-arm64 | `268a73c2a258f00899515b6c5975cc044c8cd3a9f8a1f422c33027cee673f98b` |
| linux-x64 | `ce54b784ade41f3c7d6fd37e9c54f04c874a402dca4b5ced2b4e3e7566106902` |

`bun run verify:release` verified the six artifacts against source
`251b3d9a40`. `artifacts/release-manifest.json` is machine-readable; local
`SHA256SUMS` and `SHA256SUMS.sig` are recorded. The current local build is signed
with the project-local Ed25519 key; this is **not** an independently signed
release.

## Supply chain

- Per-artifact `build-metafile.json` files exist.
- `artifacts/bundled-graph.json` links 316–317 bundled packages per artifact;
  64 packages have source-import evidence.
- `artifacts/sbom.cdx.json` links each artifact to bundled package purls.
- Unknown license items remain explicit (see `docs/engineering/OCX_SUPPLY_CHAIN.md`).
- Runtime invocation and vulnerability exploitability are not inferred.

## Android

Android release APK/AAB were rebuilt from `remote/android` in the current
source tree using the project-local keystore. APK v2 signature verified with
certificate SHA-256 `4f92e20a…`; debug APK remains reused. Physical-device and
cellular validation remain blocked. See `reports/release-provenance.json`.

## Trust limits

Signing is project-local, not an independent publisher identity. Hosted CI run
`46527195985` is green for source commit `4b9aaac`; the six local artifacts are
from `251b3d9a40` and are not claimed byte-identical to hosted builds. No public
key owner/revocation process, physical Android test, human voice corpus,
independent security/accessibility review, or real external production vendor
exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

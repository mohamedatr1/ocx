# Release provenance report

Date: 2026-11-30  
Build: `3a8f62c081`  
Exact acceptance: `c58279075c1374b95ca621346fae5e74229ec2f3`  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt sequentially from the same source commit with
`OCX_BUILD_COMMIT=3a8f62c081 bun run build --target=<target>` and
`bun run package`. The per-target build path succeeded.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `c94de7d41f98e69f576c7395d7b4e5fedd30bc051cad836e75a588329fa3ba03` |
| win32-arm64 | `110258c7a7877146cd9b56f8df47101bb5743cbb007d0f6531e60f0346588896` |
| darwin-arm64 | `971952f7eb83e5b212c826cf1deaafb677ec76e72e59b0551a462976f93e1b64` |
| darwin-x64 | `f051e7182ceea626f524b63c2cb8803447998cd7ec3bdbf7253c4dc0d2bdc45c` |
| linux-arm64 | `05eb9077283d8a3ee5abecefcd98c5bd8ffcfe8a849b502cca9e550bb6fb5a02` |
| linux-x64 | `9b1b66ce3e3ba90e52d584af339a6fe3286bd35b024f61cea1ee4c9ebea15ff0` |

`bun run verify:release` verified the six artifacts against source
`3a8f62c081`. `artifacts/release-manifest.json` is machine-readable; local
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
`46516672037` is green for source commit `45c208ce`; the six local artifacts are
from `3a8f62c081` and are not claimed byte-identical to hosted builds. No public
key owner/revocation process, physical Android test, human voice corpus,
independent security/accessibility review, or real external production vendor
exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

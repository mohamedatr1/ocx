# Release provenance report

Date: 2026-11-30  
Source/build: `7a12c49072` (`d0cdb6c5b01f3bb1398f18eb70f68d5fd9f2f5c4`)  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt from the same source commit with
`OCX_BUILD_COMMIT=7a12c49072 bun run build --all && bun run package`.
The standard Bun build path succeeded; the prior low-memory fallback was not
required for this run.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `584b353cbf51e8da24d80b07ec0a5e2b6dfa48a70cbb203b34cef0bef91d4e97` |
| win32-arm64 | `c52511ff3a06f266b9916e5e9bcecd4bcf523170b536bd0f8c5032201377005f` |
| darwin-arm64 | `6ce43b83be455f14671896a7b2cf59cb41bf2378639e8036f541da01873ab381` |
| darwin-x64 | `b07e8925f99f62e2dd300b1dc30b15b75748c54cf99930a240f53c67d0924153` |
| linux-arm64 | `00c36edc514d8781869cad43e0f0c16b1d8566446b36c863f17c577ae8850e69` |
| linux-x64 | `9f502ab9784de0745fb5d248f41a1af688f003d889f258f6daedd05fc86b9cc1` |

`bun run verify:release` verified the six artifacts against source
`7a12c49072`. `artifacts/release-manifest.json` is machine-readable; local
`SHA256SUMS` is recorded. The current local build is **unsigned**; a stale signature was removed. The project-local Ed25519 public key does not make this an independently signed release.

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
from `7a12c49072` and are not claimed byte-identical to hosted builds. No public
key owner/revocation process, physical Android test, human voice corpus,
independent security/accessibility review, or real external production vendor
exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

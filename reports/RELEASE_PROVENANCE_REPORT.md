# Release provenance report

Date: 2026-11-30  
Source/build: `ee957e7dd0` (`ee957e7dd01767a05e972aefcfd20e6c507cc070`)  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`

## Six-target rebuild

All six artifacts were rebuilt from the same source commit with
`OCX_BUILD_COMMIT=ee957e7dd0 bun run build --all && bun run package`.
The standard Bun build path succeeded; the prior low-memory fallback was not
required for this run.

| Platform | SHA-256 |
| --- | --- |
| win32-x64 | `8282ade819f073f1e158c364f885b877625c4f075e0a4a8f2ce4e5461aa547d7` |
| win32-arm64 | `03bb8193d9b579205e33cdea52f301390ca7a25a5f7bc941c2c6bf64cae6160c` |
| darwin-arm64 | `ba691d1296a2aa9e31d2b575be82cb73efac8de8e388688045b4e8053b2d0f7e` |
| darwin-x64 | `f8d83f2efd5b052d2faf8a14a8f693acd692f0021e6ef189d27b11dd676533ea` |
| linux-arm64 | `00c36edc514d8781869cad43e0f0c16b1d8566446b36c863f17c577ae8850e69` |
| linux-x64 | `9f502ab9784de0745fb5d248f41a1af688f003d889f258f6daedd05fc86b9cc1` |

`bun run verify:release` verified the six artifacts against source
`ee957e7dd0`. `artifacts/release-manifest.json` is machine-readable; local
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
run for `ee957e7dd0`, public key owner/revocation process, physical Android test,
human voice corpus, independent security/accessibility review, or real external
production vendor exists. See `docs/engineering/OCX_EXTERNAL_BLOCKERS.md`.

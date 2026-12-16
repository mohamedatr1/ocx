# Release signing

OCX release checksums and update manifests can be signed with an Ed25519 key.

## Project key

| Field | Value |
| --- | --- |
| Algorithm | Ed25519 |
| Public key | `docs/release-signing-key.pub` |
| Fingerprint (SHA-256 SPKI) | `c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b` |
| Private key | Not committed; generated for the 1.0.0 release line on 2026-11-25 and held offline by the release owner (`github.com/mohamedatr1` repository owner); optional GitHub Actions secret `OCX_RELEASE_SIGNING_KEY` |
| Owner / custody | Project release owner; private key never in repository or artifact; backup required (loss prevents signing updates under this key) |

This is a project-local engineering key. It is not an externally audited or
public-CA-attested identity and must not be described as an independent trust
anchor. Custody, rotation and revocation are documented below; the owner must
configure repository signing secrets before publishing signed 1.0.0 host
artifacts on GitHub.

## Sign and package

```powershell
$env:OCX_RELEASE_SIGNING_KEY = "$env:USERPROFILE\.local\share\ocx\keys\ocx-release-private.pem"
$env:OCX_RELEASE_PUBLIC_KEY = "docs\release-signing-key.pub"
bun run package
```

The package script writes:

- `SHA256SUMS.sig` — signature over `SHA256SUMS`;
- `release-signing-key.pub` — public key copied beside the artifacts;
- `update-manifest.json` only when `OCX_RELEASE_BASE_URL` is set to an HTTPS base URL;
- `update-assets/` containing flat, uniquely named binaries referenced by the
  update manifest.

## Verify

```powershell
bun run script/ocx-verify-release.ts packages/cli/dist-ocx
```

A signed release verifies the six artifact checksums and the checksum signature.

## Update manifest

```powershell
$env:OCX_RELEASE_BASE_URL = "https://downloads.example.invalid/ocx"
$env:OCX_RELEASE_CHANNEL = "stable"
$env:OCX_RELEASE_SIGNING_KEY = "$env:USERPROFILE\.local\share\ocx\keys\ocx-release-private.pem"
bun run package
```

The manifest URL and artifact URLs must use HTTPS. GitHub download redirects
are followed only for `github.com` URLs and only to HTTPS GitHub hosts; other
channels must serve the final URL directly. The updater rejects mismatched
hosts, unsafe file names, invalid sizes and invalid hashes. The official OCX
channel embeds the project public key `docs/release-signing-key.pub`; a custom
channel must provide its key in `OCX_UPDATE_PUBLIC_KEY` (PEM contents, not a
path).

## Official GitHub channel

The default endpoint is
`https://github.com/mohamedatr1/ocx/releases/latest/download/update-manifest.json`.
Package with the release tag URL, then upload the manifest and the flat assets
from `update-assets/` to the GitHub release:

```powershell
$env:OCX_RELEASE_BASE_URL = "https://github.com/mohamedatr1/ocx/releases/download/ocx-v1.0.0"
bun run package
# upload: update-manifest.json, update-assets/*,
#         release-manifest.json, SHA256SUMS, SHA256SUMS.sig, release-signing-key.pub, sbom.cdx.json
```

The release must be marked latest (or be the latest non-prerelease) for the
`latest/download` URL to resolve. Artifact URLs in the manifest point at the
immutable tag, so a later `latest` change does not mix versions.

## Rotation and revocation

The release key is project-local and has no public revocation service. To
rotate it:

1. Generate a new Ed25519 keypair on an offline/admin host and update
   `docs/release-signing-key.pub` plus the fingerprint table in this document.
2. Re-sign `SHA256SUMS`, every update manifest, and a release note that names
   the old and new fingerprints.
3. Publish the new public key and release note together. Clients must fail
   closed when the pinned key changes; do not auto-accept a replacement key.
4. Retain the old public key and signatures for verification of already
   published artifacts, but stop signing new releases with it.
5. If the private key is exposed, mark the release channel compromised, stop
   publishing, rotate the key, and require users to obtain the new public key
   through an independently verified channel before updating.

## Status

- Release 1.0.0 host artifacts signed locally with this project key and
  verified (`SHA256SUMS.sig` / `verify:release` when packaged); Android APK
  signed with the project EC P-256 key (v2 verified).
- Local HTTPS signed-manifest check: verified.
- Public update channel: configured; GitHub release signing secrets are
  configured and signed 1.0.0 assets are published in [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0).
- External audit of the signing process: not performed; owner custody and
  rotation/revocation procedure documented above.

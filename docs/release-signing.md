# Release signing

OCX release checksums and update manifests can be signed with an Ed25519 key.

## Project key

| Field | Value |
| --- | --- |
| Algorithm | Ed25519 |
| Public key | `docs/release-signing-key.pub` |
| Fingerprint (SHA-256 SPKI) | `c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b` |
| Private key | Not committed; generated for the 1.0.0-rc.1 release candidate and stored at `%USERPROFILE%\.local\share\ocx\keys\ocx-release-private.pem` |

This is a project-local engineering key generated on 2026-11-25. It is not an externally audited identity and must not be described as an independent trust anchor.

## Sign and package

```powershell
$env:OCX_RELEASE_SIGNING_KEY = "$env:USERPROFILE\.local\share\ocx\keys\ocx-release-private.pem"
$env:OCX_RELEASE_PUBLIC_KEY = "docs\release-signing-key.pub"
bun run package
```

The package script writes:

- `SHA256SUMS.sig` — signature over `SHA256SUMS`;
- `release-signing-key.pub` — public key copied beside the artifacts;
- `update-manifest.json` only when `OCX_RELEASE_BASE_URL` is set to an HTTPS base URL.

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

The manifest URL and artifact URLs must use HTTPS. The updater rejects redirects, mismatched hosts, unsafe file names, invalid sizes and invalid hashes. Set `OCX_UPDATE_PUBLIC_KEY` to the public key PEM contents (not a file path) when checking a signed channel.

## Status

- Signed artifacts: verified on the build host.
- Local HTTPS signed-manifest check: verified.
- Public update channel: not published.
- External audit of the signing process: not performed.

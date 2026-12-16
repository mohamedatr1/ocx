> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Release validation

## Artifacts

Built from commit `52855ba` with Bun 1.4.4 and embedded build commit `52855ba`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,357,120 | `ba5ee983abd8eb39b313cf4fc68de2b8e106f1ce1499a981996a668cb77503d3` |
| win32-arm64 | 229,571,072 | `fc73f6b9efafd900f60696f6859aa18cb4ad18a370b6ecdfc4fb0ee79408c00c` |
| darwin-arm64 | 215,196,002 | `9e742398e400fdf04775ea21e0fc841bd1016e7fa9abcddfb6377a83791383c9` |
| darwin-x64 | 215,657,952 | `ab70ebf74f0137374f860629eeaf243dcd27bc9036f43968887d31482f2148f9` |
| linux-x64 | 249,153,712 | `89bf19083bd1a782d6c1df6e558c8cdc133a7c904b8803e49d1ee7faaa38486a` |
| linux-arm64 | 243,518,456 | `f02e7f1d2a6c538ce68ce7929c19685b8648520bf1afc0096dd4a2e7d5b50775` |

`artifacts/` contains the six target directories, `SHA256SUMS`, `SHA256SUMS.sig`, `release-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`.

## Signature

The checksum file is signed with the project Ed25519 key. The verifier reported:

```text
verified 6 artifact(s) and the checksum signature
```

Public key fingerprint:

```text
c8:7b:14:e0:a0:4e:2d:5b:fa:29:8f:5b:1d:89:ce:9c:0e:8b:2e:74:24:ce:b5:53:de:99:4e:f3:ec:73:5e:3b
```

The private key is not committed; see `docs/release-signing.md`. This is a project-local engineering key, not an externally audited identity.

## Update manifest

A signed `ocx-update-manifest` was generated for a local HTTPS test channel. `ocx update --check --json` returned:

```json
{
  "endpoint": "https://localhost:8443/ocx/update-manifest.json",
  "current": "0.1.0",
  "latest": "0.1.0",
  "updateAvailable": false,
  "channel": "stable",
  "signatureVerified": true
}
```

This verifies HTTPS transport, manifest schema, host matching and Ed25519 signature verification. No public update channel is published.

## Installer

- Windows PowerShell installer/uninstaller with a local binary: pass; the installed binary ran `version --json`.
- Unix installer/uninstaller logic: executed under Git Bash with the Windows artifact (copy, chmod, version check, removal); native Linux/macOS execution not run.
- Release-URL download path: not executed against a trusted public host.

## Remaining release gates

- Execute the three ARM artifacts and the Unix installer natively; Linux x64 and macOS Intel now run in CI.
- Publish the signed assets to a public GitHub release.
- External human security/license review.
- Publicly trusted signing/attestation identity and a published update channel.
- Full upstream CLI suite on clean runners.
- Written acceptance of the remaining OSV findings.
- Byte-for-byte reproducibility or an explicit non-reproducibility policy.

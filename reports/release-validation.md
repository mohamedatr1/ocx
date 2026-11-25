# Release validation

## Artifacts

Built from commit `5ad2fb5` with Bun 1.4.4 and embedded build commit `5ad2fb5`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,271,616 | `c448440398463c609e5ec4d38fc21a0746e13be9cea4cf02acb1276e61249741` |
| win32-arm64 | 229,484,544 | `d7213d44735c9f8d22ae7b1ac46f894960508840a673c7ff577c4ecb44050f84` |
| darwin-arm64 | 215,113,442 | `4b45f038d2a1e158f9bb7b64b048376dccb949532e27ef4b5e2c31864c03d5d8` |
| darwin-x64 | 215,576,032 | `0ab8a23e14f7fdb83d8cf919a9147f5e23415e4a867c6fd4c7c01c8639154d63` |
| linux-x64 | 249,067,696 | `e66964cf81bf3b403499fb02952d59d54f953424bbbc431def3fd38b21d9cb28` |
| linux-arm64 | 243,387,384 | `ce39c6f9a951e6bbb32dcc4df9fc170549e47bb68c9b058e0d06ec807624c13c` |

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

- Execute each cross-platform artifact and the Unix installer on its target OS in CI.
- Run GitHub Actions on a real remote.
- External human security/license review.
- Publicly trusted signing/attestation identity and a published update channel.
- Full upstream CLI suite on clean runners.
- Written acceptance of the remaining OSV findings.
- Byte-for-byte reproducibility or an explicit non-reproducibility policy.

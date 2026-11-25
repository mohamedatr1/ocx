# Release validation

## Artifacts

Built from commit `17aef38` with Bun 1.4.4 and embedded build commit `17aef38`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,199,424 | `5fbaab81de525b5c727e91910a9a9d0adb91234b6d8af269c8cd67756a9f423a` |
| win32-arm64 | 229,405,184 | `0fe008dbda66b875a1513d5e7fbb19ce4ac7ba004c6f4aafd2a1300db1bcba80` |
| darwin-arm64 | 215,047,394 | `790fca088f96c74af4675a8e5e7d802e7459675c3edd2b372bda3c9e7a6a54d8` |
| darwin-x64 | 215,494,112 | `e68164d3c883edefc91126cc5136a302b92c69af4a7a87b2ee512933c40837a3` |
| linux-x64 | 248,989,872 | `4f94bb138bd1d32ce0e23825cdc7998e7ede79d8684d71cb2f96b57183c9d077` |
| linux-arm64 | 243,321,848 | `b2da4df35e9d014684b9cb03662023e51e235b3bc94cdcbc1bd10050ff2379d9` |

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

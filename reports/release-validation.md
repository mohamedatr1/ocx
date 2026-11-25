# Release validation

## Artifacts

Built from commit `9ea613f` with Bun 1.4.4 and embedded build commit `9ea613f`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,339,712 | `ee073abb17e25ad760131b51cd1957db687f010d2151a6c852dc2faf0bfe4f3d` |
| win32-arm64 | 229,552,128 | `f2c2fffa34ba8bbbf3c8cf90ad836d86971eeeabc00467187c9baafae692afa5` |
| darwin-arm64 | 215,196,002 | `20984c6c0d4a885c132649c350ada05cf27cc1709a3dcba20a47c2eac772a92a` |
| darwin-x64 | 215,641,568 | `c7ec214d7959bdb7925eccd311521e2e3a08ecad6aa8ccd2abdd0a3b0368c21e` |
| linux-x64 | 249,137,328 | `8d976c7c2ec0001fa5677ce2417cd3a168d9c0cd97b7e55cba6c848e015bcb1f` |
| linux-arm64 | 243,518,456 | `1c4c813f9b27471cde3b740e46ef1fe5c0778a76ca7c4b0a3394e5ec51eae6db` |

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

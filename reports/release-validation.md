# Release validation

## Artifacts

Built from commit `597f421` with Bun 1.4.4 and embedded build commit `597f421`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,290,048 | `066f01488a74cb417d216ed9031a23e4e660f2d800570b9dae7c173c966f7c12` |
| win32-arm64 | 229,501,952 | `4bc2139058ef50c324f36fb24d73f66c75a64b842d41798f4ff3077968b21d83` |
| darwin-arm64 | 215,129,954 | `3e0fd530415a1a4982e93244a45dcb3219ca0e9cebd770d1fce6a2fdddc26f9f` |
| darwin-x64 | 215,592,416 | `9bc25a2ddd5722f18d22e24c5e670eb1969c170cfcd721c3eb16fac666c89bc9` |
| linux-x64 | 249,084,080 | `f95b9b11dae3c479159053dd3efa254a1d82ed7845520f120f5a9031856996f3` |
| linux-arm64 | 243,452,920 | `11d0aee22029807ddaa5758c07f35541682d9c8ff3bbfadc4eb322885275f09e` |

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

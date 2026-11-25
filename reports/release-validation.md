# Release validation

## Artifacts

Built from commit `b7f9413` with Bun 1.4.4 and embedded build commit `b7f9413`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,349,952 | `56b77bb4f4388a9da2615ca3966d5678d55a6920c15f2018313e54ceb1a005b0` |
| win32-arm64 | 229,563,904 | `9638fa580f5093e00b191c389301387c89268f04cb978b3350d035f08cdb9934` |
| darwin-arm64 | 215,196,002 | `ff4ca45c9a6431f884494422bad821960abaad07d50c5a7ac9533d495baff75a` |
| darwin-x64 | 215,657,952 | `a484246ffe20dfa7846db5a70a75a1fc220d214a1548ce74329f92abf4436a59` |
| linux-x64 | 249,145,520 | `cada954d701d080c32d19953b51abac4a78f8494d3b39958e34f97d2c8720044` |
| linux-arm64 | 243,518,456 | `c9665c22bcef0503dbf6a34edcf3c2666bc5d310c2815a4b925924061b7b5b5f` |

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

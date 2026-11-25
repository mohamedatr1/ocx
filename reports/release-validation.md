# Release validation

## Artifacts

Built from commit `c610d6e` with Bun 1.4.4 and embedded build commit `c610d6e`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,294,656 | `5e3516fa10351846a291ff0af5eecf70cce046c5b5f19177a94893f5dcd7a7bd` |
| win32-arm64 | 229,506,048 | `d4854b2587ff85791b35693fc3b54b30374cb33c0292a3a38ed3d1d1665cc9f9` |
| darwin-arm64 | 215,146,466 | `cf01a9c986491cff6c3e04f7557787ecf79223979fac697545ecddad41584318` |
| darwin-x64 | 215,592,416 | `b25dfdc5369f9d50bfd664c9a47ff3b345e4fa303d987562ba6fdd08f44c7cb3` |
| linux-x64 | 249,088,176 | `6a06c482acd1791868ec2737755ae559d12408cfc6fa6e975a74b446d2eaf67c` |
| linux-arm64 | 243,452,920 | `f2e1dd84f3179d13042e2313b781c1f9a14601504fe4a47988a2064e84e861ae` |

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

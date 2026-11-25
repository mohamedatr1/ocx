# Release validation

## Artifacts

Built from commit `557df4a` with Bun 1.4.4 and embedded build commit `557df4a`.

| Platform | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| win32-x64 | 252,311,040 | `c42c39f40255ad5a3867d5b59de679dfa1142539de6972410f74f5a104712e36` |
| win32-arm64 | 229,522,944 | `ff9763c5ea740dd1382095f0d96b8c025da3169493fee57126de249d7028eb1f` |
| darwin-arm64 | 215,162,978 | `b91dd125714edbb60c2cb7127e77e7567d56ea0b0147f13f3e923bc382e9b237` |
| darwin-x64 | 215,608,800 | `ce2f050d35480ae8cbcec65722172974a269257647f669ab5fc2665a8d23327d` |
| linux-x64 | 249,104,560 | `eb0b64bae402ef5ea758c4d133771a1ce6bd434f8e3d755e1ec178369ab4ab6a` |
| linux-arm64 | 243,452,920 | `eb1ef960bae45b6edfeec3c1a01b8de7fa4905bdbba4c892d5ccafd9c366ea39` |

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

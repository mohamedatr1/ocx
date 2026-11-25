> This report records the development-fork build. For the standalone overlay build, see `reports/standalone-validation.md`.

# Release validation

## Artifacts

Built from commit `0534768` with Bun 1.4.4 and embedded build commit `0534768`.

| Platform | Size (bytes) | SHA-256 |
| --- | --- | --- |
| win32-x64 | 252,143,104 | `57dc461a4895347b88f4315dfc75c7be2e1f8fbdfc541dc700922efc3903b9f7` |
| win32-arm64 | 229,351,424 | `a759d595790947d167099577e6a21255ee50d7d4f63e2de79e1c9fae7603641f` |
| darwin-arm64 | 214,997,858 | `63d2fd2ef22481ecefd190cd652dd24a3285bf3995f924badac9661dd32e513f` |
| darwin-x64 | 215,444,960 | `2ae7d5008b41043d9caddf6232c6a835158f955658f49f33361d762afc240266` |
| linux-x64 | 248,936,624 | `806d54ba6f721971264f2cb096d301aa18236860093bb47bd0bd9cd0af2df5c1` |
| linux-arm64 | 243,256,312 | `6538a770cb623bba190d6e13bf179694fae6afa13ea9b0ba94e511b05cc50e49` |

`packages/cli/dist-ocx/` contains the six target directories, `SHA256SUMS`, `release-manifest.json`, `update-manifest.json`, `release-signing-key.pub`, `SHA256SUMS.sig` and `sbom.cdx.json` (2,188 components including voice models and whisper.cpp engine assets). `script/ocx-package.ts --verify` executed the host `win32-x64` artifact and checked OCX/upstream versions; cross-target artifacts were hash/manifest/SBOM checked but not executed.

## Installer

- `packaging/install.ps1 -Binary ... -Prefix <temp> -NoModifyPath`: pass; installed binary ran `version --json`. Release downloads reject redirects and validate the manifest format/hash.
- `packaging/uninstall.ps1`: pass; executable removed, data retained.
- Unix installer/uninstaller: executed under Git Bash with the Windows artifact (copy, chmod, version check, removal); native Linux/macOS execution not run.
- Release-URL download path: not executed against a trusted HTTPS host. The updater manifest/stage path was tested separately.
- SHA-256 sums verified with `script/ocx-verify-release.ts`; an Ed25519 signature over the checksum file was generated and verified with a local test key. An official release key/signing identity is not configured.
- `actionlint` 1.7.12 validates both workflow YAML files; workflows were not executed on GitHub Actions.

## Update and rollback

- Manifest validation, HTTPS enforcement, channel matching, redirect rejection, hash/path checks, streamed size caps and version comparison: unit tested and exercised against a local HTTPS channel.
- Live local HTTPS channel: manifest check, artifact download/SHA-256 verification, staging, Windows scheduled swap and rollback verified against a test executable with an unsigned test manifest.
- The packaging pipeline generated `update-manifest.json` with an Ed25519 signature. `ocx update --check` accepted it with `signatureVerified: true`; the same unsigned test manifest was rejected when `OCX_UPDATE_PUBLIC_KEY` was configured.
- No official public update channel is configured in this build; users must set a trusted endpoint and an official public key for signed updates.

## Remaining release gates

- Execute each cross-platform artifact and the Unix installer on its target OS in CI.
- External human security/license review.
- Official signing/attestation identity and a published checksum/update channel.
- Full upstream CLI suite on clean runners.
- Written acceptance of the remaining OSV findings (`reports/vulnerability-findings.md`).

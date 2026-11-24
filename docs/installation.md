# Installation

OCX installs alongside OpenCode. It does not modify or overwrite an existing `opencode` installation.

## Requirements

- Bun `1.4.4` for source builds (the version pinned by upstream v2.4.1).
- Git.
- Windows x64, macOS ARM64/x64, or Linux x64 for the intended initial matrix. Only Windows x64 was built and exercised on the build host; see `docs/compatibility.md`.

## From source

```sh
git clone <your-ocx-repository> ocx
cd ocx
bun run upstream
bun run build
```

Output:

```text
artifacts/ocx-<platform>-<arch>/bin/ocx[.exe]
```

Build all six targets and package them:

```sh
bun run build --all
bun run package
```

The standalone overlay project pins upstream OpenCode at `6f05140` and applies the OCX overlay and patch series. Only Windows x64 was executed on the build host; the other targets require native CI runners.

Verify:

```sh
./artifacts/ocx-windows-x64/bin/ocx.exe version --json
```

## From a release

No public OCX download endpoint is configured in this build. The installers accept an explicit HTTPS base URL and verify the release manifest and SHA-256:

```sh
./overlay/packaging/install.sh --base-url https://your-release-host/ocx --version 0.1.0
```

```powershell
.\overlay\packaging\install.ps1 -BaseUrl https://your-release-host/ocx -Version 0.1.0
```

The release base must contain `<version>/release-manifest.json` and the artifact paths listed there. A release directory produced by `script/ocx-package.ts` also contains `SHA256SUMS`, `SHA256SUMS.sig`, `update-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`. Set `OCX_RELEASE_BASE_URL` while packaging to generate a signed update manifest whose artifact URLs point at the release host. Verify a downloaded release directory and signed checksum file with:

```sh
bun run overlay/script/ocx-verify-release.ts artifacts [public-key.pem]
```

Signing is performed by the packaging script when `OCX_RELEASE_SIGNING_KEY` is set; the local verification used a test Ed25519 key, and an official release key is still required before publishing. The Windows installer adds `%LOCALAPPDATA%\ocx\bin` to the user PATH unless `-NoModifyPath` is passed. The Unix installer writes a marked line to existing shell profiles unless `--no-modify-path` is passed.

Local binary install:

```sh
./overlay/packaging/install.sh --binary ./artifacts/ocx-linux-x64/bin/ocx
```

```powershell
.\overlay\packaging\install.ps1 -Binary .\artifacts\ocx-windows-x64\bin\ocx.exe
```

## Uninstall

```sh
./overlay/packaging/uninstall.sh            # removes the executable, keeps user data
./overlay/packaging/uninstall.sh --purge    # also removes OCX data/config/state/cache
```

```powershell
.\packaging\uninstall.ps1
.\packaging\uninstall.ps1 -Purge
```

Uninstalling OCX never removes OpenCode configuration, credentials, sessions or databases.

## Coexistence with OpenCode

- OCX writes its own config/data/state/cache under `ocx/`.
- Existing OpenCode paths are read only for diagnostics (and for explicit optional policy-profile edits).
- The OCX security profile is never installed automatically.
- Do not set global XDG overrides just for OCX; use `OCX_*_DIR` variables instead.

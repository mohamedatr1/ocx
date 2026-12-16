> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-12-02):** engine `v2.4.3`, 278 OCX tests, release APK built and v2-signed, **INTERNAL VALIDATION READY — not production ready**. Historical artifact evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Installation

OCX installs alongside the upstream application. It does not modify or overwrite an existing `opencode` installation.

## Requirements

- Bun `1.4.4` for source builds (the version pinned by upstream v2.4.3).
- Git.
- Windows x64, Linux x64, macOS Intel, macOS ARM64, Windows ARM64 or Linux ARM64. CI executes all six native runner targets, including ARM64. See `docs/compatibility.md`.

## From source

```sh
git clone https://github.com/mohamedatr1/ocx.git ocx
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

The standalone overlay project pins upstream engine at `4e517ca` and applies the OCX overlay and patch series. CI executes Linux x64/ARM64, Windows x64/ARM64 and macOS Intel/ARM64 natively.

Verify:

```sh
./artifacts/ocx-windows-x64/bin/ocx.exe version --json
```

## From a release

Download the platform archive from the [`ocx-v1.0.0-rc.1` GitHub release](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0-rc.1), extract it, and run the binary directly, or install the extracted binary with the source installer:

```sh
./overlay/packaging/install.sh --binary ./ocx-linux-x64/bin/ocx
```

```powershell
.\overlay\packaging\install.ps1 -Binary .\ocx-windows-x64\bin\ocx.exe
```

For a self-hosted HTTPS release endpoint, the installers can also fetch a release manifest and verify the artifact SHA-256:

```sh
./overlay/packaging/install.sh --base-url https://your-release-host/ocx --version 1.0.0-rc.1
```

```powershell
.\overlay\packaging\install.ps1 -BaseUrl https://your-release-host/ocx -Version 1.0.0-rc.1
```

The release base must contain `<version>/release-manifest.json` and the artifact paths listed there. A release directory produced by `script/ocx-package.ts` also contains `SHA256SUMS`, `SHA256SUMS.sig`, `update-manifest.json`, `release-signing-key.pub` and `sbom.cdx.json`. Set `OCX_RELEASE_BASE_URL` while packaging to generate a signed update manifest whose artifact URLs point at the release host. Verify a downloaded release directory and signed checksum file with:

```sh
bun run overlay/script/ocx-verify-release.ts artifacts [public-key.pem]
```

Signing is performed by the packaging script when `OCX_RELEASE_SIGNING_KEY` is set. The 1.0.0-rc.1 artifacts are signed with a project-local Ed25519 key; it is not an externally audited identity or a public update-channel trust anchor. The Windows installer adds `%LOCALAPPDATA%\ocx\bin` to the user PATH unless `-NoModifyPath` is passed. The Unix installer writes a marked line to existing shell profiles unless `--no-modify-path` is passed.

## Existing upstream engine profile

Both installers opt in to a one-time, non-destructive profile import during
their verification run (`OCX_IMPORT_OPENCODE=1`). A direct binary install can
request the same import explicitly:

```sh
OCX_IMPORT_OPENCODE=1 ocx version --json
```

```powershell
$env:OCX_IMPORT_OPENCODE = "1"
ocx version --json
Remove-Item Env:OCX_IMPORT_OPENCODE
```

The import:

- copies existing global `opencode.json(c)`, `cli.json`, `tui.json`, and the
  `agent/` and `command/` directories when the OCX target does not already have
  them;
- makes relative `plugin`, `plugins`, `skills.paths`, and `instructions` paths
  absolute so they continue to resolve from the engine config tree;
- copies `auth.json` when OCX has no auth file, and copies missing provider
  credentials from the upstream engine database when the OCX database already
  exists;
- never overwrites existing OCX config/auth/agent/command files; credentials are
  merged only when missing, and config files are copied only when absent;
- is safe to repeat; to import a fresh copy of an existing config file, remove
  the OCX-owned target first;
- does not copy engine sessions, history, databases, service registration, or
  runtime state. OCX keeps its separate database/runtime namespace.

Provider/model definitions from the imported `opencode.json(c)` and credentials
then appear in OCX. Secrets are copied into the private OCX data directory and
are not printed.

Local binary install:

```sh
./overlay/packaging/install.sh --binary ./artifacts/ocx-linux-x64/bin/ocx
```

```powershell
.\overlay\packaging\install.ps1 -Binary .\artifacts\ocx-windows-x64\bin\ocx.exe
```

## Android companion

The signed release APK is `artifacts/ocx-remote-<version>.apk` (package
`dev.ocx.remote`). Install it with:

```sh
adb install -r artifacts/ocx-remote-1.0.0-rc.1.apk
```

Build it from `remote/android` as described in
[docs/remote/ANDROID_BUILD.md](remote/ANDROID_BUILD.md). The debug build uses the
separate `dev.ocx.remote.debug` ID and can be installed beside release.

## Uninstall

```sh
./overlay/packaging/uninstall.sh            # removes the executable, keeps user data
./overlay/packaging/uninstall.sh --purge    # also removes OCX data/config/state/cache
```

```powershell
.\overlay\packaging\uninstall.ps1
.\overlay\packaging\uninstall.ps1 -Purge
```

`-Purge`/`--purge` honors `OCX_*_DIR` and XDG state/config/data/cache overrides and removes only OCX-owned roots, including prompt-completion learning. Without purge, user data is left intact. Uninstalling OCX never removes engine configuration, credentials, sessions or databases.

## Coexistence with the upstream application

- OCX writes its own config/data/state/cache under `ocx/`.
- At install/first-run opt-in, OCX imports a copy of the existing upstream engine
  profile and provider credentials; it never writes to the engine's config.
- Existing Upstream paths are otherwise read only for diagnostics (and for
  explicit optional policy-profile edits).
- The OCX security profile is never installed automatically.
- Do not set global XDG overrides just for OCX; use `OCX_*_DIR` variables instead.

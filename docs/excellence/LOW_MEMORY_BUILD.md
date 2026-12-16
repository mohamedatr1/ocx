# Low-Memory Build Procedure

The 8 GB Windows host cannot run the default OCX bundle and Gradle release build concurrently. The successful 2026-12-03 build used the following sequential procedure.

## Preconditions

- Run only one memory-heavy build at a time.
- Stop Gradle daemons before a host build:
  `gradle --stop`
- Do not run CLI/TUI typechecks while the OCX bundle is compiling.
- Close unrelated filesystem-heavy work. Do not terminate unrelated user processes.

## OCX host binary (Windows x64)

```powershell
$env:OPENCODE_CHANNEL = "stable"          # no inline source map
$env:OCX_BUILD_NO_MINIFY = "1"
$env:OCX_BUILD_NO_BYTECODE = "1"
$env:OPENCODE_TARGET = "windows-x64"
$env:OCX_BUILD_COMMIT = (git rev-parse --short HEAD)
$env:BUN_JSC_forceRAMSize = "1536"

cd upstream
bun run --cwd packages/cli build --ocx --single --skip-web-ui --skip-install --outdir=dist-ocx
```

Result: `upstream/packages/cli/dist-ocx/ocx-windows-x64/bin/ocx.exe`, ~199 MB. The low-memory fallback is larger than a minified build; it is not a size optimization.

## Android release APK

```powershell
cd remote/android
$env:JAVA_HOME = "F:/ocx-toolchain/jdk-17.0.21.1+2"
$env:ANDROID_HOME = "F:/ocx-toolchain/android-sdk"

F:/ocx-toolchain/gradle-8.9/bin/gradle.bat --offline --no-daemon `
  "-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m" `
  :app:assembleRelease `
  -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease
```

Disabling `lintVital*` is required only for this constrained host. CI must run the normal lint step. The release remains signed with the project-local EC P-256 key.

## Post-build verification

```powershell
artifacts/ocx-windows-x64/bin/ocx.exe version --json
apksigner verify --verbose --print-certs remote/android/app/build/outputs/apk/release/app-release.apk
sha256sum artifacts/ocx-windows-x64/bin/ocx.exe artifacts/ocx-remote-1.0.0-rc.1.apk
```

## Current results (2026-12-03)

- Host binary: `973c1a1912cbfc4a318638e4d2620f257ab04af9bec1736a75bb6cf12d69c489`
- Host archive: `c479c9ae9af3e301ba36d81dec1b088c54207c0a828a520e0bde0ebecf74f6dd`
- APK: `897296c0a87a85285e5c7431295b2eb33f137a7c6bfd6d852f87fac92e1b91b0`
- APK signature: v2 verified, EC P-256

## Remaining build work

- Run the normal lint-enabled release build in CI with adequate memory.
- Build/smoke-test all six targets sequentially.
- Run the current hosted CI pipeline on the exact committed revision.

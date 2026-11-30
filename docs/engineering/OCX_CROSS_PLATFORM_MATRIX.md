# OCX Cross-Platform Matrix

Date: 2026-11-30

| Target | Build | Tests | Runtime executed | Status |
| --- | --- | --- | --- | --- |
| Windows x64 | yes | yes (local) | yes | locally validated |
| Windows ARM64 | cross-built | not locally run | no | **not natively validated** |
| Linux x64 | cross-built | CI historical only | no | **not natively validated here** |
| Linux ARM64 | cross-built | CI historical only | no | **not natively validated here** |
| macOS Intel | cross-built | CI historical only | no | **not natively validated here** |
| macOS Apple Silicon | cross-built | CI historical only | no | **not natively validated here** |
| Android release | rebuilt APK/AAB, v2 signature verified | Android tests skipped | no | **device/cellular blocked** |
| Android debug APK | reused prior pipeline | not run | no | **not rebuilt** |

The six host artifacts were identity-verified locally from the build source, but
native execution on non-Windows targets requires hosted/native runners. A
cross-build is not a native pass.

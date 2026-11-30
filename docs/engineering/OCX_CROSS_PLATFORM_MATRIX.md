# OCX Cross-Platform Matrix

Date: 2026-11-30

| Target | Build | Tests | Runtime executed | Status |
| --- | --- | --- | --- | --- |
| Windows x64 | yes | yes (local + hosted CI) | yes | locally and hosted validated |
| Windows ARM64 | hosted CI build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| Linux x64 | hosted CI build | hosted CI tests | yes (GitHub runner) | hosted native build/test pass |
| Linux ARM64 | hosted CI build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| macOS Intel | hosted CI build | hosted CI tests | yes (GitHub runner) | hosted native build/test pass |
| macOS Apple Silicon | hosted CI build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| Android release | rebuilt APK/AAB, v2 signature verified | hosted CI Android unit tests pass | no | **device/cellular blocked** |
| Android debug APK | built in Android CI job | hosted CI unit tests pass | no | local debug artifact reused |

The six host artifacts were identity-verified locally and built/tested on native
hosted runners by GitHub Actions run `46516672037`. Android unit tests and the
debug build pass in hosted CI; physical-device/cellular execution remains absent.

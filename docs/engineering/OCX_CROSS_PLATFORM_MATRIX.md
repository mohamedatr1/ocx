# OCX Cross-Platform Matrix

Date: 2026-11-30

| Target | Build | Tests | Runtime executed | Status |
| --- | --- | --- | --- | --- |
| Windows x64 | yes | yes (local + hosted CI) | yes | locally and hosted validated |
| Windows ARM64 | hosted release build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| Linux x64 | hosted release build | hosted CI tests | yes (GitHub runner) | hosted native build/test pass |
| Linux ARM64 | hosted release build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| macOS Intel | hosted release build | hosted CI tests | yes (GitHub runner) | hosted native build/test pass |
| macOS Apple Silicon | hosted release build | hosted CI tests | yes (GitHub ARM runner) | hosted native build/test pass |
| Android release | rebuilt APK/AAB, v2 signature verified | hosted CI Android unit tests pass | no | **device/cellular blocked** |
| Android debug APK | built in Android CI job | hosted CI unit tests pass | no | local debug artifact reused |

The six host artifacts were identity-verified locally, tested by GitHub Actions
run `46516672037`, and built for all six targets by hosted release run
`46520462724`. Hosted assembly/signing remains blocked by the absent signing
secret; local signing is project-local. Android unit tests and the
debug build pass in hosted CI; physical-device/cellular execution remains absent.

# Android build

## Toolchain

- JDK 17+ (source/target compatibility is Java 17; the 1.0.0 release build was verified with JDK 21.0.7)
- Android SDK platform 35, build-tools 35.0.0, platform-tools
- Gradle 8.9
- AGP 8.7.3, Kotlin 2.0.21, Compose BOM 2024.12.01
- minSdk 26, target/compileSdk 35
- App version: `dev.ocx.remote`, versionName `1.0.0`, versionCode 4 (see `version.json` and `scripts/verify-identity.ts`)

`remote/android/local.properties` points at the SDK and is not portable:

```properties
sdk.dir=/absolute/path/to/android-sdk
```

Set `JAVA_HOME` to a JDK 17 or newer installation and `ANDROID_HOME` to the SDK. This
repository does not vendor a `gradlew` wrapper, so use an installed Gradle 8.9
or invoke `gradle` from the toolchain:

```bash
cd remote/android

# debug APK (separate application ID: dev.ocx.remote.debug)
gradle :app:assembleDebug

# signed release APK + AAB (requires keystore.properties)
gradle :app:assembleRelease :app:bundleRelease
```

The release build was verified on this tree with:

```bash
apksigner verify --verbose --print-certs app/build/outputs/apk/release/app-release.apk
# Verifies; verified using v2 scheme: true
```

Outputs:

- `app/build/outputs/apk/debug/app-debug.apk`
- `app/build/outputs/apk/release/app-release.apk`
- `app/build/outputs/bundle/release/app-release.aab`

A built release APK is copied to
`artifacts/ocx-remote-<version>.apk` with a `.sha256` file.

Current 1.0.0 release build (2026-12-16): see [RELEASE.md](RELEASE.md) for the
exact APK path, SHA-256 and signer-certificate fingerprint. Signature remains
APK Signature Scheme v2, EC P-256, with the same project release signer so
updates install in place over `1.0.0-rc.1`.

The checked-in Gradle properties constrain Gradle and Kotlin compiler memory
(1.5 GiB / 1 GiB) and use in-process Kotlin compilation on low-memory hosts.
On this Windows host the Gradle shell launcher could not resolve a path
containing `+` through MSYS, so the build was invoked through the Gradle
launcher jar directly:

```bash
java -Dorg.gradle.appname=gradle \
  -Dorg.gradle.java.home='C:\path\to\jdk-17' \
  -classpath 'C:\path\to\gradle-8.9\lib\*' \
  org.gradle.launcher.GradleMain :app:assembleDebug --no-daemon
```

Typography bundles Geist / Geist Mono for UI text (`remote/android/third_party/geist-OFL.txt`) and IBM Plex Mono for code/terminal text (`remote/android/licenses/OFL-IBM-Plex-Mono.txt`), both under the SIL Open Font License 1.1.

## Release signing

Create `remote/android/keystore.properties` (not committed):

```properties
storeFile=keystore/ocx-remote-release.jks
storePassword=...
keyAlias=ocx-remote
keyPassword=...
```

Generate the key once with `keytool -genkeypair -v -keystore ... -keyalg EC
-groupname secp256r1 -validity 10000 -alias ocx-remote`. Back up the keystore
and passwords; losing them prevents updating an installed app.

Release builds are signed only when `keystore.properties` exists. A debug APK
is not a production artifact.

## Build variants

- `dev.ocx.remote.debug` — debug suffix, installable beside release.
- `dev.ocx.remote` — release application ID.

## Tests

```bash
./gradlew :app:testDebugUnitTest
```

Unit tests cover pairing URI validation and URL policy (including mixed-label
IPv4 policy bypasses), canonical request construction, pairing proof/API,
model parsing robustness (malformed host JSON/SSE field shapes), approval/tool
parsing, notification key/decision contracts, busy state, stop UI, interrupt
handling and diff parsing. Compose screenshot rendering uses Robolectric native
graphics; see `app/src/test/...`.

## Device install

```bash
# release build (same signature as published OCX Remote builds)
adb install -r app/build/outputs/apk/release/app-release.apk

# debug build (can be installed beside release)
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The owner validated the Android client on a physical device, including
cross-network cellular use and real voice input (2026-12-16); see
[PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md). Emulator substitute evidence
remains historical (`docs/testing/android-emulator-validation.md`). Upgrade,
rollback and de-registration steps are in
[COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md).

## SDK/API notes

- Android Keystore EC P-256 keys are used for device signatures.
- `POST_NOTIFICATIONS` is requested on Android 13+.
- Camera permission is requested only when scanning a pairing code.
- Cleartext is allowed at the OS layer for Tailscale CGNAT/loopback because
  Android cannot express a CIDR in `network_security_config`; the app rejects
  any other HTTP host.
- The app does not use a WebView; no remote content is rendered as code.
- Notification/deep-link identifier extras are validated before navigation;
  prompt drafts are not written to plaintext storage if encrypted preferences
  are unavailable, and Settings surfaces an encryption warning.
- Android release signing: the project-local keystore is not committed; back up
  the keystore and passwords (see [RELEASE.md](RELEASE.md)).

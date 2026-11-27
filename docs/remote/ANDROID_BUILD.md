# Android build

## Toolchain

- JDK 17 (tested Temurin 17.0.21.1)
- Android SDK platform 35, build-tools 35.0.0, platform-tools
- Gradle 8.9
- AGP 8.7.3, Kotlin 2.0.21, Compose BOM 2024.12.01
- minSdk 26, target/compileSdk 35

`remote/android/local.properties` points at the SDK and is not portable:

```properties
sdk.dir=/absolute/path/to/android-sdk
```

Set `JAVA_HOME` to a JDK 17 installation, then:

```bash
cd remote/android

# debug APK
./gradlew :app:assembleDebug

# release APK + AAB (requires keystore.properties)
./gradlew :app:assembleRelease :app:bundleRelease
```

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

Typography uses IBM Plex Mono under the SIL Open Font License; the license text is in `remote/android/licenses/OFL-IBM-Plex-Mono.txt`.

## Release signing

Create `remote/android/keystore.properties` (not committed):

```properties
storeFile=../keystore/ocx-remote-release.jks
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

The unit tests cover pairing URI validation, URL policy, diff parsing and
canonical request construction. Compose screenshot rendering uses Robolectric
native graphics; see `app/src/test/...`.

## Device install

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

There is no emulator image or hypervisor on the build host used for this
release. The APK was compiled and unit-tested, and Compose screens were rendered
through Robolectric for visual review; physical-device execution and a live
Play installation require the owner's device.

## SDK/API notes

- Android Keystore EC P-256 keys are used for device signatures.
- `POST_NOTIFICATIONS` is requested on Android 13+.
- Camera permission is requested only when scanning a pairing code.
- Cleartext is allowed at the OS layer for Tailscale CGNAT/loopback because
  Android cannot express a CIDR in `network_security_config`; the app rejects
  any other HTTP host.
- The app does not use a WebView; no remote content is rendered as code.

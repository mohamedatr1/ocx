# Releasing OCX

OCX releases are built from this overlay repository, never from an edited `upstream/` checkout.

## 1. Prepare the overlay tree

```sh
bun run upstream
bun run apply
bun install --cwd upstream --frozen-lockfile --os=* --cpu=* --libc=*
bun run verify:separation
```

Run the OCX tests, CLI/TUI tests and lint from `upstream/` as described in `CONTRIBUTING.md`.

## 2. Build the targets

```sh
bun run build --all
```

This produces `artifacts/ocx-<platform>-<arch>/` for win32-x64, win32-arm64, darwin-arm64, darwin-x64, linux-x64 and linux-arm64.

Only the host artifact can be executed locally. Target-OS smoke tests belong in CI or on native runners.

Build the Android companion from the same source tree:

```sh
cd remote/android
gradle :app:assembleRelease :app:bundleRelease
apksigner verify --verbose --print-certs app/build/outputs/apk/release/app-release.apk
```

Copy the release APK to `artifacts/ocx-remote-<version>.apk` and write a
`.sha256` file. The release APK uses `dev.ocx.remote`; debug builds use the
separate `dev.ocx.remote.debug` ID.

## 3. Package

```sh
bun run package
```

This creates `SHA256SUMS`, `release-manifest.json` and `sbom.cdx.json` in `artifacts/`.
For 1.0.0, the Windows host artifact was built locally and the Android APK is
`artifacts/ocx-remote-1.0.0.apk`; the six-target `/release` workflow builds and
signs all host targets when the owner configures the repository secrets.

For a signed checksum file and update manifest:

```sh
export OCX_RELEASE_SIGNING_KEY=/secure/path/ocx-release.key
export OCX_RELEASE_PUBLIC_KEY=/secure/path/ocx-release.pub
export OCX_RELEASE_BASE_URL=https://your-release-host/ocx
export OCX_RELEASE_CHANNEL=stable
bun run package
```

The private key must never be committed or uploaded as an artifact. Back it up offline and rotate it only with a documented release note.

## 4. Verify the packaged artifact

```sh
bun run overlay/script/ocx-verify-release.ts artifacts [artifacts/release-signing-key.pub]
```

Run the identity gate and host binary:

```sh
bun run verify:release
artifacts/ocx-windows-x64/bin/ocx.exe version --json
```

`verify:release` additionally requires the manifest `buildCommit` to match the
source HEAD and the host binary's reported `build`; checksum-only verification
is not sufficient.

Run the TUI smoke test on the host, then test `/voice` and `/ocx`.

## 5. Publish

1. Tag the commit: `git tag ocx-v1.0.0` (the 1.0.0 release line).
2. Push the commit and tag to your own repository.
3. Publish `artifacts/` contents and the checksums/SBOM as release assets.
4. Set `OCX_RELEASE_BASE_URL` to the immutable release asset base, upload
   `update-manifest.json` and `update-assets/*`, plus the Android APK/AAB and
   checksums. Point the GitHub release `latest` alias at it. OCX clients check
   `https://github.com/mohamedatr1/ocx/releases/latest/download/update-manifest.json`
   by default; a self-hosted channel sets `update.endpoint`.
5. Record the artifact hashes and known limitations in the release notes.

The repository intentionally has no configured remote; add your own origin first.

## Reproducibility

Byte-for-byte reproducibility of the compiled Bun binary has not been verified. Publish and test the exact artifact that users download. Do not claim that a rebuild from the same commit will produce the same hash until that is demonstrated.

# Baseline build

## Command

```sh
bun run --cwd packages/cli build --single --skip-web-ui --skip-install
```

## Environment

- Windows x64, Bun 1.4.4.
- `--single` = host target only.
- `--skip-web-ui` = no web asset archive; OCX does not ship the web UI.
- `--skip-install` = use existing host dependencies. The first attempt without it tried to install every platform's native packages and hit `ENOSPC` in Bun's cache (system drive had under 1 GB free).

## Result

- Exit 0.
- Artifact: `packages/cli/dist/cli-windows-x64/bin/opencode.exe` (251,317,248 bytes).
- `--version`: `opencode v0.0.0-main-202611241626` (local build fallback; release builds set `OPENCODE_VERSION`/channel).
- `--help`: native command tree renders, exit 0.

## Limits

This is a host-only baseline. It does not verify macOS, Linux, ARM64, musl, the web UI, installers or the release matrix. The all-platform build requires a system drive with enough free space for Bun's cache.

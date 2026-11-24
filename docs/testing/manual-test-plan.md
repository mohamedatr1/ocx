# Manual test plan

These are the remaining cross-platform, OS-level and external-channel checks. Voice, model, benchmark, evaluation and local updater paths were exercised on the Windows build host and are recorded in the reports.

## Voice

- [ ] Install whisper.cpp and `ocx voice setup --model base`.
- [ ] `ocx voice devices` lists a real microphone.
- [ ] Record Arabic, English and French samples; confirm Unicode and punctuation.
- [ ] Confirm `dictate` shows a preview and never submits.
- [ ] Confirm temporary audio is deleted by default; `--keep-audio` retains under `<data>/voice`.
- [ ] Cancel during recording; confirm process/device cleanup.
- [ ] Test missing microphone and missing model diagnostics.
- [ ] Test Piper `speak` with a configured voice and each OS player.

## Cross-platform

- [ ] Build and run on macOS ARM64 and x64.
- [ ] Build and run on Linux x64 (glibc and musl).
- [ ] Build/run on Linux ARM64 only after toolchain verification.
- [ ] Confirm `ocx --help`, version, index, memory, verify and security smoke tests.
- [ ] Verify symlinks are real and app typecheck passes.

## Security

- [ ] `ocx security sandbox --verify` with bubblewrap on Linux; confirm `verified` only when the probe succeeds.
- [ ] Confirm Windows reports no native sandbox and WSL is not called a Windows sandbox.
- [ ] Server: bind non-loopback without password; confirm high finding.
- [ ] Policy profile: install/uninstall against a real OpenCode config with comments and unknown keys.
- [ ] Update: stage a valid artifact, corrupt checksum, wrong host, downgrade, rollback; confirm current version untouched on failure.

## Models/eval

- [ ] `ocx model list` and `recommend` against configured providers.
- [ ] Benchmark one model with 1 run; confirm recorded latency.
- [ ] Run `typescript-add` against a real model; confirm workspace cleanup and honest metrics.
- [ ] Confirm token/cost are `null` when the provider omits them.

## Install/update/uninstall

- [ ] Clean install from a release base.
- [ ] Verify PATH changes and removal on uninstall.
- [ ] Confirm OpenCode config, sessions and credentials remain untouched.
- [ ] Confirm `--purge` removes only OCX data.

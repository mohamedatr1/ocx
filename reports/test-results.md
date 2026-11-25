> Development-fork evidence. For the current standalone overlay build, see `reports/standalone-validation.md`.

# Test results

## Executed on the build host

| Command | Result |
| --- | --- |
| `bun install --frozen-lockfile` | success (with documented upstream patch warnings) |
| `bun run lint` (after `script/check-greys.ts` Windows fix) | exit 0; warnings only |
| `bun run typecheck` | with the app declaration symlink materialized: **37/37 tasks pass**; without materialization only `@opencode/app` fails on the Windows symlink limitation |
| `cd packages/cli && bun run typecheck` | pass |
| `cd packages/cli && bun run test` | 416 pass, 20 skip, 5 fail, 1 error (environment-sensitive; see baseline) |
| `cd packages/ocx && bun run typecheck` | pass, 67 files |
| `cd packages/ocx && bun test` | 72 pass, 0 fail |
| `cd packages/cli && bun test test/ocx-contract.test.ts test/ocx-tui.test.ts` | 6 pass, 0 fail |
| `bun run build:ocx` | success; Windows x64 artifact |
| `bun run script/ocx-package.ts --verify` | success; SHA-256 + release manifest + SBOM + checksum signature (test Ed25519 key) |
| `script/ocx-verify-release.ts` | 6 artifacts + checksum signature verified |
| `cd packages/tui && bun run typecheck` | pass |
| TUI plugin/keymap tests | 5 pass, 0 fail (custom builtin slash command + plugin keymap) |
| TUI full suite | 1,713 pass, 16 skip, 8 fail on this host (timeouts/Node ESM reload/theme checks); failures are environment-sensitive |
| `actionlint` 1.7.12 | workflows pass lint |
| Git Bash installer/uninstaller | pass (Windows artifact; native Unix not run); local-binary path only |

## Built-binary smoke tests

- `ocx --version` → `ocx v0.1.0 (OpenCode 2.4.1)`; `ocx version --json` → OCX `0.1.0`, upstream `2.4.1`, build `17aef38`.
- `ocx --help` lists native + OCX commands; `ocx native update --help` shows the native upgrade surface.
- `ocx index build/status/search/symbol/impact` on a 3-file fixture.
- `ocx memory enable/remember/list/search/export/import/stats`.
- `ocx security secrets` (finds the fixture `.env` AWS example, redacts the value).
- Repository secret scan without an allowlist: 13,180 files scanned, 24 findings, all in upstream test fixtures; repository `.ocxsecretignore` was not trusted. With `OCX_SECRET_ALLOWLIST` pointing at the reviewed file: 8,608 scanned, 4,579 allowlisted, 0 findings.
- `ocx security audit`/`report` (exit 1 on critical fixture finding); full repository audit scanned 8,608 files with no truncation and reported no secret or offline dependency findings.
- `ocx security sandbox --verify` reported `misconfigured`/`wsl`, never `verified`; `security server --live` reported the local service and non-loopback listeners.
- `ocx security deps --online`: 2,058 packages; 59 advisories (25 high, 29 medium, 5 low, 0 critical), triaged in `reports/vulnerability-findings.md`.
- `ocx security profile install/status/uninstall` against a fake OpenCode config.
- `ocx verify --dry-run`, `ocx verify --yes`, `ocx verify --yes --security`.
- `ocx doctor --full --json` (18 ok, 15 info, 0 error on the fixture environment).
- `ocx voice setup` real engine + tiny model download; `voice transcribe` English/French exact and Arabic via Piper sample; `voice dictate` real microphone capture; cleanup verified.
- `ocx model benchmark` free model: 1/1 successful, 5757 ms; `ocx eval run` `typescript-add`: pass in 114 s.
- `ocx update` against a local HTTPS channel: manifest check, verified stage, Windows scheduled swap, rollback; generated signed manifest accepted with `signatureVerified: true`; unsigned manifest rejected when a key was configured.
- TUI command plugin: host-provided builtin slash commands load and run. In the built `ocx.exe`, PTY smoke runs verified `/voice` with Start recording, Choose microphone and Choose language; a live language list including German (de); a microphone list with three detected devices; a real start/stop recording through ffmpeg and the system microphone with a live REC waveform, elapsed timer, microphone label and clickable Stop button in the prompt footer; `/voice status`; `/model` with a searchable list of about 600 models; `/ocx` help; and the `/index`, `/memory`, `/security`, `/verify`, `/doctor`, `/eval`, `/config` and `/upstream` commands.
- `ocx upstream check` live: upstream v2.4.1 matches the lock.
- PowerShell installer + uninstaller with a local binary.

## Failed / blocked

- OS-level sandbox verification and macOS/Linux runtime execution were not performed. Live OSV lookup was performed separately (2,058 packages).
- Upstream CLI suite failures: askpass timeout, debug paths assertion, mini handler shell error, service registration timeout, upgrade help timeout, one runner error.

`ocx model list --json` returned 603 live models after the final build, and `ocx model recommend --task tests` produced metadata-backed recommendations. The 77 OCX tests include catalog/engine manifests, update/allowlist/upstream hardening and metric parsing; live provider benchmark/evaluation evidence is recorded above.

## Evidence policy

A test that was skipped or timed out is recorded as such. No “all tests passed” claim is made for suites with failures, and the root test script is intentionally not treated as a suite.

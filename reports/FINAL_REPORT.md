# OCX Final Report — Phases 0–15

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-12-04 (current local update; the 2026-11-30 snapshot remains below as historical evidence)  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.3`  
Upstream pin: `4e517ca4987fd57daffef1b47dd16c31c165b114` (`v2.4.3`)  
Current local build: `8574b95`  
Current host binary SHA-256: `e439ec8b4d530e9127490fdb7934257cb23ad29a5deac53558ce4631ec3ff019`  
Current Android APK SHA-256: `897296c0a87a85285e5c7431295b2eb33f137a7c6bfd6d852f87fac92e1b91b0`

Historical baseline (2026-11-30): OCX `1.0.0-rc.1` / OpenCode `2.4.1`, build
`251b3d9a40`, exact acceptance `251b3d9a402b28a8de57f149b0977e085b65dfad`,
270 tests / 1,792 assertions, host SHA-256
`1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`.

## Verdict

**NOT PRODUCTION READY — INTERNAL VALIDATION ONLY.**

The current local tree pins OpenCode `v2.4.3`, all 29 OCX patches apply, CLI/TUI
typechecks pass, 278 OCX package tests and 11 core egress tests pass, and the
2026-12-04 provider-request truncation fix is verified end to end. A Windows
host binary was rebuilt and smoke-tested on 2026-12-04; the existing signed
host archive and signature predate that rebuild. A release APK from this tree
was previously built and smoke-tested. Remote pairing now supports normal
LANs, and OCX update notifications are separated from the embedded OpenCode
updater. Hosted CI and six-target release evidence below are retained for the
historical `251b3d9a40` snapshot; no new hosted run is claimed for the current
local build.

Independent review, physical Android/cellular validation, human multilingual
voice, public key ownership/revocation, a real production agent, and the
remaining OS-sandbox/TOCTOU/taint work stay open. No phase is promoted to
production readiness by this report.

## 2026-12-04 update — provider HTTP 400 and egress body integrity

Intermittent `Provider request failed with HTTP 400` errors from OpenCode Go
were returning an empty response body. A captured outgoing request showed the
JSON ending at `[REDACTED:private-key]`: the egress private-key rule matched an
unterminated PEM block through `$` and replaced the rest of the request body.
The provider received malformed JSON.

### Fix

- Complete PEM blocks are matched only across PEM characters and escaped
  newlines, never across JSON structure.
- Unterminated PEM blocks — for example a key cut off by a tool-output limit —
  are matched separately and stop at the first non-PEM character instead of
  consuming the remainder of the request.
- Egress redaction now decodes and re-encodes gzip, deflate, Brotli and zstd
  request bodies. Unknown encodings still fail closed.
- Regression coverage: truncated PEM keeps valid JSON; complete PEM redacts
  without damaging surrounding JSON; gzip bodies remain gzip and redacted;
  unsupported encodings fail closed.

Files: `overlay/packages/core/src/plugin/ocx-egress.ts`,
`overlay/packages/core/test/ocx-egress.test.ts`.

### Verification

| Check | Result |
| --- | --- |
| Core egress tests | **11 pass / 0 fail**, 24 assertions |
| Full OCX package tests | **278 pass / 0 fail**, 1,839 assertions |
| Rebuilt host binary | `2.4.3`, build `8574b95`, 255,120,896 bytes |
| Host binary SHA-256 | `e439ec8b4d530e9127490fdb7934257cb23ad29a5deac53558ce4631ec3ff019` |
| Installed binary match | `~/.local/bin/ocx.exe` matches artifact SHA-256 |
| Installed smoke | `ocx run --model opencode-go/deepseek-v4.1-flash#max` returned `OK` |
| Previously failing session | Resumed and executed tool calls with no HTTP 400 before the test timeout |
| Restart | TUI PID `11452`, background server PID `6760`, working directory `D:\Security-Operations-Platform` |

The restarted TUI uses the rebuilt binary. This closes the observed empty-400
failure path; it does not change the production-readiness verdict or the
external gates below.

## 2026-12-02 update — pairing, update separation, upstream 2.4.3

### Remote pairing

- Host address selection now prefers Tailscale, then private LAN
  (`10/8`, `172.16/12`, `192.168/16`), then link-local/loopback. It ignores
  internal interfaces and deprioritizes virtual-only adapters.
- Android accepts plain HTTP for those private ranges plus `.local`/`.lan`
  names; public HTTP remains rejected.
- Manual pairing supports a pasted `ocx://pair?...` link and an empty
  fingerprint via the documented trust-on-first-use proof/pin flow.
- The Android manual screen has **Test connection**, reporting host name, OCX
  version, latency and pairing state before a code is submitted.
- The QR scanner re-arms after a rejected code instead of freezing.
- `ocx remote pair` prints the copyable pairing link; its browser page adds
  copy-code/copy-link buttons, a connection test and an expiry countdown.
- `ocx remote doctor` lists every candidate address, bind mode and live
  endpoint reachability.

### OCX-owned updates

- OCX processes set `OPENCODE_DISABLE_AUTOUPDATE=1`; the upstream TUI
  `UpdateSource` is not passed in OCX mode. `ocx native` keeps upstream
  behavior.
- The TUI `/update` command and background notice use the OCX release channel
  only, cached for 12 hours and shown once per version.
- Default endpoint:
  `https://github.com/mohamedatr1/ocx/releases/latest/download/update-manifest.json`.
- The project Ed25519 public key is embedded for the official channel; custom
  mirrors use `OCX_UPDATE_PUBLIC_KEY`. GitHub release redirects are restricted
  to HTTPS GitHub hosts.
- `ocx upgrade` and `ocx uninstall` are hidden and refused in OCX mode.
- Release packaging emits flat `update-assets/*`; tag builds publish a GitHub
  release with manifest, update assets, installer archives and checksums when
  the signing secret is configured.

### Usability

- `ocx doctor` emits safe, prioritized **Next steps** commands in human and
  JSON output.
- `ocx version` reports update channel, endpoint and signature policy, and
  falls back to defaults when the config is corrupt.

### Current build evidence

| Item | Value |
| --- | --- |
| Upstream | `v2.4.3`, `4e517ca4987fd57daffef1b47dd16c31c165b114` |
| Patches | 29 apply; patch ownership check PASS |
| OCX tests | **278 pass / 0 fail**, 1,839 assertions (OCX package); **11 / 0**, 24 assertions (core egress) |
| CLI/TUI typecheck | PASS against v2.4.3 (2,313 / 2,019 files); 2026-12-03 evidence, not rerun after the egress change |
| Repository gate | `bun run check`: PASS (2026-12-03; not rerun after the egress change) |
| Windows host binary | `artifacts/ocx-windows-x64/bin/ocx.exe`, 255,120,896 bytes |
| Host binary SHA-256 | `e439ec8b4d530e9127490fdb7934257cb23ad29a5deac53558ce4631ec3ff019` |
| Host archive | `artifacts/ocx-windows-x64-1.0.0-rc.1.zip` (2026-12-03; predates the 2026-12-04 binary rebuild) |
| Host archive SHA-256 | `c479c9ae9af3e301ba36d81dec1b088c54207c0a828a520e0bde0ebecf74f6dd` |
| Host signing | Existing `SHA256SUMS.sig` predates the 2026-12-04 rebuild; the new binary is not re-signed |
| Android APK | `artifacts/ocx-remote-1.0.0-rc.1.apk`, 35 MB, `dev.ocx.remote` |
| APK signature | APK Signature Scheme v2 verified; EC P-256 project key |
| APK SHA-256 | `897296c0a87a85285e5c7431295b2eb33f137a7c6bfd6d852f87fac92e1b91b0` |
| Android tests | `ProtocolTest`, `PairingProofTest`, `PairingApiTest`: BUILD SUCCESSFUL |
| Binary smoke | `ocx version --json` reports 2.4.3; `ocx upgrade` exits 2; help hides upgrade/uninstall. |

The host binary in `artifacts/` was rebuilt on 2026-12-04 after the egress
fix using normal minification and bytecode (no `OCX_BUILD_NO_*` overrides).
The APK is the earlier release build and was not rebuilt for this egress-only
change. The Gradle release build disabled lint (`-x lintVitalAnalyzeRelease -x
lintVitalReportRelease -x lintVitalRelease`), so it still requires a normal CI
lint run.

### Remaining external gates

Physical Android camera/Keystore/cellular validation, human multilingual voice
corpus, independent security/accessibility/license review, public signing-key
ownership/rotation/revocation, a real external production agent, and OS-level
sandbox/TOCTOU/taint closure remain **blocked or incomplete**. The local APK
signature is project-local, not a public CA or Play identity.

## Current verification (historical 2026-11-30 snapshot)

| Check | Result |
| --- | --- |
| OCX tests | **270 pass / 0 fail**, 1,792 assertions |
| Exact acceptance | PASS at clean `251b3d9a40`; Android skipped locally, hosted Android companion PASS |
| Static/patch gate | PASS; 27 patches owned; identity checks pass |
| Release identity | six artifacts verified; build `251b3d9a40` |
| Hosted CI | run `46527195985`: 9/9 jobs at `4b9aaacf19` (pre-profile-import); feature rerun failed at runner startup |
| Hosted release build jobs | run `46520462724`: all six targets + verify PASS; assembly/signing job failed only on missing signing secret |
| Local signing | project-local Ed25519 `SHA256SUMS.sig` verified; not independent |
| Host SHA-256 | `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68` |
| SBOM / bundled graph | six artifacts; 316–317 packages each; SBOM links present |
| External validation | **BLOCKED** |

## Runtime separation (OCX vs OpenCode)

OCX uses separate engine roots and a separate service identity:

- data/sessions: `$XDG_DATA_HOME/ocx`;
- config: `$XDG_CONFIG_HOME/ocx`;
- state/service: `service-ocx.json`;
- distinct service port;
- client identity `ocx`;
- compiled entrypoint sets `OCX_ISOLATED=1`.

Verified smoke: `ocx service start` with temporary `OCX_HOME` produced
`service-ocx.json`, port `31804`, and `.local/share/ocx/opencode.db`;
`ocx service stop` stopped only OCX. Old pre-isolation sessions stay in the
OpenCode root and are not migrated or deleted.

Details: `docs/OCX_ISOLATION.md`.

## Phases 0–14

| Phase | Status | Main result |
| --- | --- | --- |
| 0 | DONE | Baseline architecture, audit IDs, reproducible benchmarks, patch inventory |
| 1 | PARTIAL | Dependency task graph, evidence, stable failures, completion gate |
| 2 | PARTIAL | Retries/classification, timeouts, process-tree cleanup, idempotency, recovery, ownership, destructive approval |
| 3 | PARTIAL | Final-boundary authorization, injection fixtures, path/network guards, redaction, remote revocation |
| 4 | PARTIAL | Project map detectors, rename correctness, scale fixtures, mandatory context, memory expiry |
| 5 | PARTIAL | Six verification states, tree-bound/stale evidence, partial-failure rejection, review aid |
| 6 | PARTIAL | Implementation gate for placeholders/fake success, TUI width/line-end tests |
| 7 | PARTIAL | Provider error normalization, SSE dedupe/order/reconnect, model capability requirements |
| 8 | PARTIAL | Measured 1k/10k/50k budgets, p50/p95, startup/incremental/query/RSS |
| 9 | PARTIAL | Activation lock, concurrent rejection, stale lock, ENOSPC fault, SIGKILL phases |
| 10 | PARTIAL | Artifact metafiles, bundled graph, SBOM links, explicit license unknowns |
| 11 | PARTIAL | Six-target provenance, manifest/checksums; local project-key signature; hosted six-target build PASS; Android APK/AAB rebuilt and v2-verified |
| 12 | PARTIAL | Synthetic voice/TUI evidence; human multilingual corpus blocked |
| 13 | BLOCKED | Machine gate refuses release without external inputs |
| 14 | INTERNAL VALIDATION READY | Reconciliation, exact acceptance, final release decision |
| 15 | NOT PRODUCTION READY | Closure register, pinned egress, isolation, production acceptance; OS sandbox/external gates open |

Canonical index: `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`; Phase 15: `docs/engineering/OCX_FINAL_PRODUCTION_REPORT.md`, `OCX_PRODUCTION_CLOSURE_REGISTER.md`, `OCX_PRODUCTION_ACCEPTANCE.md`.

## Phase 8 performance evidence

Repeated synthetic runs on this host:

| Files | Build p50 | Build p95 | Peak RSS | Incremental p95 |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 718 ms | 917 ms | 101.1 MB | 90 ms |
| 10,000 | 6.86 s | 8.33 s | 127.2 MB | 141 ms |
| 50,000 | 33.9 s | 40.0 s | 263.2 MB | 344 ms |

These are synthetic fixtures with one symbol per file, not the real 8.8k-file
repository, and are not a universal speed claim. Details:
`docs/engineering/OCX_PERFORMANCE_EVIDENCE.md`.

## Supply chain

- `artifacts/bundled-graph.json`: 316–317 bundled packages per artifact, 64 with
  source-import evidence.
- `artifacts/sbom.cdx.json`: artifact components and six dependency links.
- Unknown/review licenses: `@anthropic-ai/claude-agent-sdk` (`SEE LICENSE`),
  `@opentui/core-*` binaries (LGPL expression), `caniuse-lite` (CC-BY-4.0),
  `spdx-exceptions` (CC-BY-3.0). None is silently approved.
- Runtime invocation is not inferred from bundling.

## Phase 15 closure

- Added `network-pinned.ts`: default `safeFetch` connects to the validated
  address via custom HTTP(S) lookup while preserving Host/SNI.
- Added OpenCode profile-import and credential-merge tests; suite is now 270
  tests / 1,792 assertions.
- Rebuilt six artifacts from `251b3d9a40`; local build is signed with the project-local key (`SHA256SUMS.sig` verified).
- Created closure register, production acceptance, security acceptance,
  cross-platform matrix, final benchmarks, release readiness and owner
  validation guide.
- Hosted CI passed for the preceding feature build: run `46527195985`, 9/9 jobs
  at `4b9aaacf19`; feature rerun failed at runner startup (no steps).
- Hosted release run `46520462724`: six target builds and verify passed; assembly/signing job failed only because `OCX_RELEASE_SIGNING_KEY` is absent.
- Production verdict remains blocked by OS sandbox/TOCTOU/taint, independent
  review, Android/human/signing/vendor/license gates.

## External blockers

`reports/external-validation.json` is **blocked**:

- physical Android device + cellular SIM;
- human English/French/Algerian-Arabic/code-switch corpus with consent and
  independent scoring;
- independent security, accessibility and license review;
- public signing-key owner plus rotation/revocation process;
- real external production agent endpoint/credentials.

## Residual local risks

- No OS sandbox or complete prompt-injection taint tracking.
- Direct DNS-to-socket pinning is implemented; proxy-aware pinning is not.
- Windows path TOCTOU/hardlink-origin limits remain; no OS sandbox.
- No independent human verification review; review module is a deterministic aid.
- No real disk-full volume or every-fsync crash test.
- No real-repository transaction/refs optimization; scale fixture is synthetic.
- No production vendor interoperability claim.
- Old sessions from the shared era are not migrated automatically.

## Claims not made

- Not production-ready.
- Not independently signed or independently reviewed.
- Not physically Android/cellular validated.
- Not human-voice validated.
- No OS sandbox.
- No “installed = reachable” or “vulnerable = exploitable” claim.

## Reproduction

```text
bun install --frozen-lockfile
bun run upstream
bun run apply
bun run check
bun run acceptance
# Sequential per-target builds were used on this host (build --all crashed once)
bun run build --target=win32-x64
bun run build --target=win32-arm64
bun run build --target=darwin-x64
bun run build --target=darwin-arm64
bun run build --target=linux-x64
bun run build --target=linux-arm64
bun run package
bun run verify:release
bun scripts/external-validation.ts
```

The release gate must retain `artifacts/acceptance.json`, the six artifact
hashes, provenance, SBOM/bundled graph and external validation status.

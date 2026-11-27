# Phase 0 forensic audit

Date: 2026-11-27  
Auditor: OCX engineering  
Baseline source: `23bb222`; audit report commit: `c5d2e9b67e`  
Upstream: OpenCode `2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Host: Windows 11 x64, Bun `1.4.5`, JDK 17, Android SDK 35  
Scope: repository, build, CLI/TUI, voice, index, memory, quality, security, model/eval,
remote companion, Android companion, installers, CI and release documentation.

No production code was changed during this audit. Measurements below are from
the current worktree unless marked as historical. Historical benchmark lines are
quoted from the dated documents in `docs/testing/` and `reports/`; they were not
re-run merely to make this report look green.

## 1. Executive finding

OCX is a real overlay product, not a mock: it has a working CLI/TUI, local voice,
SQLite project index and memory, security/quality commands, a signed host build,
and a signed Android remote companion. The host and remote paths are exercised by
real pinned-OpenCode integration tests.

The largest product gaps are not basic wiring. They are:

0. **Immediate P0: pairing proof is not bound to the QR fingerprint when the
   optional `s` key is absent.** The Android verifier compares the server-supplied
   fingerprint string to the QR and verifies the server proof with the
   server-supplied public key, but never recomputes `SHA-256(SPKI)` from that
   key. The TUI QR intentionally omits `s`, and the CLI fallback omits it when
   `/v1/health` fails. A malicious endpoint can return the QR fingerprint with
   an attacker key and a valid self-signed proof. TLS tunnel mode mitigates a
   network MITM, but private HTTP/manual pairing is exposed. This must be fixed
   before further feature work; see the security addendum below.
1. **The project index and memory are not connected to agent context.** They are
   queryable through `ocx index` and `ocx memory`, but no prompt/context adapter
   consumes them. The intended token-efficiency value of the index is therefore
   not realized.
2. **There is no adaptive model router.** Recommendations and benchmarks exist,
   but `models.autoSwitch` is configuration-only and no request path consults it.
3. **Secret redaction is an output/memory boundary, not a pre-provider-request
   boundary.** Source and prompts can still be sent to a configured provider by
   upstream behavior; OCX does not currently intercept or classify that egress.
4. **Remote capabilities are coarse scopes, not per-operation capabilities.**
   Host filesystem mode in particular is a broad operator opt-in.
5. **Android and remote integration are not part of CI.** The Android app has
   unit/screenshot tests, but no release job builds or tests it, and no physical
   device is available.
6. **The index is a full synchronous rebuild in watch mode**, with a 41-second
   historical result for 1,050 files. It is not yet an incremental, bounded
   project-intelligence engine.
7. **Version and release documentation drift.** `upstream.lock` still says
   `ocxVersion: 0.1.0` while packages claim `1.0.0-rc.1`; reports name older
   release sources and builds.
8. **No OS sandbox.** OCX correctly reports this; it must remain a release gate,
   not be relabeled.

The product should be hardened and measured incrementally. The roadmap in
[`ROADMAP.md`](../ROADMAP.md) starts with truth/guardrails, then security,
architecture adapters, performance, context/token integration, routing,
intelligence, memory/workflow, voice, Android and distribution.

## 2. Repository shape and dependency map

```text
root
├─ overlay/                     OCX source copied over the upstream checkout
│  ├─ packages/ocx/             services: config, paths, index, memory, security,
│  │                            quality, models, eval, voice, diagnostics, update
│  ├─ packages/cli/             OCX command specs/handlers, TUI plugins, remote
│  ├─ packages/tui/             TUI completion tests
│  ├─ packaging/                installers and purge tests
│  └─ script/                   package/dev/release verification
├─ patches/                     10 reviewable upstream patches
├─ scripts/                     upstream, apply, build, package, separation checks
├─ upstream/                    pinned OpenCode checkout (ignored/generated)
├─ remote/android/              Kotlin Android companion and signed APK/AAB
├─ docs/                        product, audit, security, testing and remote docs
├─ reports/                     historical evidence reports
├─ .github/workflows/           CI and release workflows
└─ upstream.lock                pinned source and verification metadata
```

### Build and packaging

- `scripts/build.ts` resets and cleans `upstream/`, applies the overlay, installs
  the frozen lockfile, and compiles Bun standalone targets. `--package` invokes
  `script/ocx-package.ts` and `--verify`.
- `scripts/apply.ts` copies `overlay/` over upstream and applies `patches/`.
- `scripts/verify-separation.ts` enforces the upstream patch allowlist and
  prevents overlay files from shadowing tracked upstream files.
- `scripts/verify-repo.ts` rejects private machine paths, private keys, obvious
  tokens, and tracked generated directories.
- The host executable is a single compiled Bun artifact. Current Windows x64
  artifact: **242 MiB**. Android release APK: **~35 MiB**.
- The Android app is a separate Kotlin/Compose client with REST + SSE, Keystore
  keys, CameraX/ML Kit pairing, and a signed release build.

### OCX-owned vs upstream-owned

| Area | Owner | Evidence |
| --- | --- | --- |
| Agent loop, providers, tools, sessions, permissions, LSP, MCP, compaction | Upstream | `upstream/packages/core/src/**`; `docs/baseline/feature-overlap.md` |
| CLI command tree and TUI | Upstream, patched minimally | `patches/0004`, `0005`, `0006`; OCX handlers under `overlay/packages/cli/src/commands/handlers/ocx` |
| Product identity, config/paths, diagnostics, updater | OCX | `overlay/packages/ocx/src/{paths,config,version,diagnostics,update}` |
| Local voice | OCX | `overlay/packages/ocx/src/voice/**`, TUI voice plugin |
| Project index and memory | OCX | `overlay/packages/ocx/src/index/**`, `memory/**` |
| Security scanning/policy/audit/sandbox reporting | OCX | `overlay/packages/ocx/src/security/**` |
| Verification gate | OCX | `overlay/packages/ocx/src/quality/**` |
| Model recommendations/benchmarks/eval | OCX | `overlay/packages/ocx/src/models/**`, `eval/**` |
| Prompt completion/ghost text | OCX plugin | `overlay/packages/cli/src/ocx/complete/**` |
| Remote companion protocol | OCX | `overlay/packages/cli/src/remote/**` |
| Android companion | OCX | `remote/android/app/src/main/java/dev/ocx/remote/**` |

### Upstream patch surface

Ten patches are currently allowlisted. They touch the root package,
CLI package/build registration, model snapshot, TUI plugin hooks, grey check,
and remote/pair command registration. This is a manageable patch surface, but it
is still coupled to upstream file layout and must be covered by a compatibility
test on every upstream sync.

## 3. Critical execution paths

### CLI

`ocx` binary → patched upstream `packages/cli/src/index.ts` → Effect command tree
→ lazily imported handler → OCX service or upstream server. The OCX command tree
adds `doctor`, `version`, `update`, `upstream`, `voice`, `index`, `memory`,
`security`, `verify`, `model`, `eval`, `config`, `remote`, and `native`.

### TUI

`ocx` with no subcommand starts the upstream TUI. OCX registers TUI plugins for
prompt completion, voice and `/pair`/command families through the public plugin
API. Prompt completion paints ghost text through renderer/editor APIs and does
not patch the composer. The TUI is the primary UI; Android is a companion.

### Voice

Microphone capture (`ffmpeg`/`arecord`/`parecord`) → 16 kHz WAV preprocessing →
optional Silero VAD for longer input → local whisper.cpp → JSON segments →
deterministic cleanup/confidence/boilerplate rejection → optional user-approved
AI polish → editable review → composer insertion. Audio is deleted unless
retention is enabled.

### Project index

`git ls-files` (or bounded walk) → sensitive/binary/ignored filters → content
hash + mtime comparison → heuristic symbol/import/reference extraction →
SQLite + FTS5. `watch` currently calls a full `buildIndex` repeatedly; the
incremental checks avoid re-reading unchanged files but still enumerate and
walk the full project on every interval.

### Security and quality

`ocx security` scans repository files, parses lockfiles, optionally queries OSV,
inspects server/policy/sandbox state and writes redacted audit JSONL. `ocx verify`
detects ecosystem scripts, executes via argv arrays with timeout/output caps,
optionally adds a secret/dependency summary, and emits JSON/Markdown evidence.

### Remote

`ocx remote start` spawns a detached `remote serve` process. The public listener
is authenticated by signed device requests and exposed through private bind or
tunnel; the admin listener is loopback-only with a runtime bearer token. Android
pairs with a single-use code, keeps an ECDSA P-256 key in Keystore, signs every
request, consumes SSE events, and exposes chat/files/agents/models/forms/
approvals. Host filesystem mode adds absolute-path browsing and folder creation
only after explicit `filesystem=host` consent.

### Android

Kotlin/Compose: onboarding/pairing (camera/manual), Home, Projects, Sessions,
Activity, Settings, Chat, Files/Computer, Diff, forms/approvals. It has 26
Kotlin source files, 5 protocol tests and 7 screenshot tests. It is not built or
tested by CI, and no physical device is attached to this host.

## 4. Security trust boundaries and controls

### Strong or credible controls

- Signed request canonicalization includes method, path+query, timestamp, nonce,
  body hash; server enforces clock skew and nonce replay cache.
- ECDSA P-256 device identity; server proof verification; single-use 60-bit
  pairing code, TTL, rate limits, device expiry/revocation and loopback admin
  token.
- Tunnel TLS verification; private HTTP restricted in app code to loopback or
  CGNAT/Tailscale ranges; private route uses WireGuard/Tailscale.
- Project filesystem paths are relative-only, traversal-rejected, realpath
  contained; remote host-file paths are absolute-only, realpath-contained to
  host roots, read-capped and mkdir-only.
- Secret scanning/redaction is centralized for CLI output, memory writes, audit
  logs and quality reports; repository-controlled ignore files are not trusted.
- Update path uses HTTPS, channel/version/host checks, streamed size caps,
  archive traversal rejection, hash checks, optional Ed25519 and rollback.
- No telemetry; voice and index/memory are local by default; voice polish is
  opt-in and sends transcript only.
- Sandbox reporting is truthful; no OS sandbox is claimed.

### Gaps that block a security-first production claim

1. **Pre-provider secret boundary missing.** Redaction is applied to OCX output,
   memory, audit and quality reports, not to the upstream provider request.
   There is no deterministic classifier/policy that prevents secrets from being
   included in source/context sent to a model. This is the highest-priority
   security/product gap.
2. **Capability granularity.** Remote device scopes are coarse (`projects`,
   `sessions`, `chat`, `files`, `diff`, `models`; `approvals` is opt-in, reserved
   `terminal`). There is no distinct read/write/delete/shell/network capability,
   no per-root file grant and no step-up approval for destructive actions.
3. **Host filesystem mode is broad.** `filesystem=host` permits reading all
   account-accessible files and creating directories; it is explicitly opt-in
   and should remain so. Existing paired devices with `files` inherit it.
4. **Android transport policy.** `usesCleartextTraffic="true"` is enabled
   globally. App validation restricts plain HTTP to loopback/CGNAT, but the
   Android platform still permits cleartext for any URL used by a future code
   path. A stricter network-security policy or a private-mode network design is
   required.
5. **No OS sandbox.** Permission prompts are UX/policy guardrails, not process
   isolation. This is accurately documented but remains a high-impact open gate.
6. **Prompt injection trust boundary is documented, not enforced by a context
   assembly layer.** Because index/memory are not injected into agent context
   today, the immediate attack surface is smaller than the target architecture,
   but the eventual context engine must label repository/tool/memory content as
   untrusted data and keep policy instructions out of it.
7. **Android/remote release evidence is weak.** No CI job builds the Android
   companion, runs the live remote integration test, or checks the APK signature;
   no physical-device/network-handoff test exists.
8. **Process/resource limits** exist for quality/voice but not a unified
   sandboxed execution path for agent tools; upstream tools inherit host rights.

### Release/version inconsistencies

- `upstream.lock` says `ocxVersion: 0.1.0`; `overlay/packages/ocx/package.json`
  says `1.0.0-rc.1`; README and reports mix release-candidate and older build
  identifiers.
- `docs/architecture.md` says OCX adds no network listener, but the remote
  companion is a listener/tunnel. The remote docs describe it separately.
- The release workflow builds host artifacts and verifies host signatures but
  does not build/test/sign the Android companion.
- `reports/FINAL_REPORT.md` still contains historical release-source/build
  identifiers that do not describe the current worktree.

## 5. Performance and resource baseline

Measured on this host for this audit:

| Scenario | Result |
| --- | ---: |
| `ocx version --json` | 194 ms |
| `ocx doctor --json` | 328 ms |
| `ocx index status --json` | 793 ms |
| Host artifact | 242 MiB |
| Android release APK | ~35 MiB |
| OCX source | ~1.7 MiB |

Historical, dated evidence (not re-run during this audit):

| Scenario | Result |
| --- | --- |
| OCX tests | 158 pass / 1,400 expect / 39 files (current audit) |
| CLI contract/TUI | 6 pass / 56 assertions (current audit) |
| Index build, 71 files | 312 ms |
| Index build, 305 files | 5.9 s |
| Index build, 1,050 files | 41.3 s |
| Full monorepo index | not completed after >30 min; stopped |
| Voice base model, 6 synthetic samples | WER 0.153 / CER 0.061 / identifiers 0.722 |
| Voice small model, same suite | WER 0.103 / CER 0.046 / identifiers 0.833 |
| Host build | 252 MB historically; current artifact measured below |

### Hotspots

- **Index**: synchronous enumeration/read/extraction and one large transaction;
  no worker pool, no per-file cancellation, `watch` starts a full scan every
  interval. Large-repo completion and peak RSS are unmeasured.
- **Index memory/DB growth**: FTS content is capped per file, but no DB size cap,
  retention/compaction or cache invalidation policy is evident.
- **TUI bundle**: `complete/words.ts` is ~191 KB of bundled frequency data plus
  a large predictor/ghost implementation; startup impact is not separated from
  the compiled binary baseline.
- **Remote**: model/agent catalogs are projected and cached for 60 seconds; home
  loading is now parallel per project. JSON responses are not compressed and
  message/tool payloads can be large; Android full-transcript refreshes and SSE
  tool events trigger debounced full session reloads.
- **Android**: 35 MB APK; no release CI or physical performance trace. Chat
  rendering parses markdown per message and holds a 150-message window; model
  picker catalog can be hundreds of entries.
- **Voice**: local model downloads and CPU inference dominate; optional assets
  are separate, which is good for base distribution.
- **Startup**: version/doctor are sub-second, but no cold/warm P50/P95 baseline
  across repeated runs, no idle RSS, no low-resource 8 GB benchmark.

### Performance hypotheses to validate

- Full index time is dominated by sequential filesystem/hash/extraction and
  SQLite writes; a bounded worker pool plus change journal should materially
  reduce incremental latency, but must be measured.
- Android chat latency is dominated by network/tunnel and full refresh requests,
  not only Compose layout; request coalescing/conditional GET and smaller
  message projections may help.
- The compiled binary size is mostly upstream; optional OCX assets already help.
  Further size work must not remove required offline behavior.

## 6. Token and context construction map

Current reality:

```text
user prompt
  → upstream OpenCode session context builder
  → upstream provider request
  → upstream compaction when needed
  → model response / tool loop
  → TUI / remote SSE
```

OCX currently adds:

- prompt completion (local, no model call);
- voice transcription and optional transcript-only polish;
- index/memory/quality/model commands available to the user;
- a deterministic eval harness that can record input/output tokens when the
  agent output exposes them.

OCX does **not** currently:

- inject index symbols, imports/impact, tests/config relationships or memory
  into the agent prompt;
- count tokens or estimate cost per task in the normal CLI/TUI path;
- build task-specific context or deduplicate/stale-check context;
- maintain a response cache keyed by model/config/context;
- route a task to a model based on measured capability (the config field
  `models.autoSwitch` is not used by a request path);
- enforce a pre-provider secret-redaction boundary;
- label retrieved repository/memory text as untrusted data in a context
  assembly layer.

The upstream compaction system is substantial and should be reused, not
replaced. OCX's opportunity is a **context adapter**: deterministic retrieval
and labeling before the upstream request, with token accounting and explicit
cache semantics.

## 7. Duplicate, dead, coupled or expensive code

- `complete/words.ts` is a large generated/bundled prior (~191 KB); it is
  functionally justified but makes the completion subsystem disproportionately
  large and should be measured/optional if supported.
- Several historical reports and audit docs describe older release sources,
  binaries and test counts. They are useful history but must not be read as
  current evidence; the current release is `1.0.0-rc.1` and HEAD is newer than
  the published source label.
- `docs/architecture.md`'s “no listener” statement is stale relative to the
  remote companion.
- `models.autoSwitch` is dead configuration until a router consumes it.
- Index and memory are isolated CLIs with no integration adapter; this is both a
  product gap and a duplication risk if a future context engine reimplements
  retrieval incorrectly.
- Remote and TUI each have their own formatting/error handling; some code is
  necessarily separate (Kotlin vs TypeScript), but shared protocol schemas are
  **not** generated into Android. Manual DTO parsing is a drift risk.
- Upstream patch surface is small but coupled to file paths; each upstream sync
  requires contract/regression validation.

## 8. Prioritized risk and defect register

Severity: **P0** blocks the stated vision/critical safety; **P1** high release
or quality risk; **P2** important follow-up.

| ID | Severity | Finding | Evidence / impact | Status |
| --- | --- | --- | --- | --- |
| F00 | P0 | Pairing proof is not bound to QR fingerprint when `s` is absent | Android verifier accepts server-supplied key; TUI/CLI QR can omit `s`; MITM/manual pairing risk | **Hotfix implemented, Android tests pass, release APK rebuilt and signature-verified** |
| F01 | P0 | Index/memory not connected to agent context | No imports of `index/query` or `memory/store` in prompt/agent paths; only CLI handlers | Open |
| F02 | P0 | No pre-provider secret/redaction boundary | Redaction used in output/memory/audit/quality, not upstream provider calls | **HTTP/WebSocket provider egress redaction added; prompt-injection trust boundary remains** |
| F03 | P0 | No adaptive model router | `models.autoSwitch` unused; `recommendModels` only CLI | Open |
| F04 | P0 | Android/remote not in CI; physical/network handoff untested | Android debug unit tests/APK now in CI; signed release and physical handoff remain open | **Partially fixed** |
| F05 | P1 | Cleartext permit globally in Android manifest | `usesCleartextTraffic="true"` with app-side URL validation only | **Redirects disabled, saved URLs revalidated, expired credentials pruned; global cleartext exception remains for private HTTP** |
| F06 | P1 | Capability scopes are coarse; host-filesystem broad | `remote/store.ts` scopes; `filesystem=host` all roots | **Approvals opt-in, policy retroactive, host-folder creation now requires files scope; fine-grained fs capabilities and host-root policy open** |
| F07 | P1 | No OS sandbox | `security/sandbox.ts` capability detection only; docs admit | Open |
| F08 | P1 | Index watch/full scan and large-repo latency | `index/handlers/watch` loops `buildIndex`; 41s/1,050 files historical | Open |
| F09 | P1 | No token accounting/context cache/task construction | No context subsystem; eval only records nullable metrics | Open |
| F10 | P1 | Version/release/docs drift | `upstream.lock` 0.1.0 vs package 1.0.0-rc.1; architecture listener claim stale | Open |
| F11 | P1 | Remote auth/transport needs independent review and negative tests | Good controls exist but no external audit; no Android fuzz/CI | Open |
| F12 | P2 | Prompt-injection boundary not enforced by context layer | Future context injection must label untrusted data | **System trust boundary added; task-scoped context integration still open** |
| F13 | P2 | Validated memory/learning workflow absent | Memory CRUD/provenance exists; Observe→Approve loop absent | Open |
| F14 | P2 | Quality gate not integrated into task workflow | CLI verify only; no durable phase/evidence pipeline | Open |
| F15 | P2 | Voice corpus synthetic only | Docs state no natural corpus | Open |
| F16 | P2 | Update public channel/signing trust not production | Local project key; no public channel | Open |
| F17 | P2 | No AST-grade indexing for all languages | Heuristic extractor; confidence labels and limitations exist | Open |
| F18 | P2 | TUI/Android UX regressions from recent fixes lack physical validation | QR/browser, interrupt, host filesystem UI only compiled/screenshot tested | Open |
| F19 | P0 | Release verification command/path is broken; packaging does not enforce release signatures; only host target verified | `ocx-release.yml`, `scripts/package.ts`, `scripts/build.ts` | **Command/path/signing fixed; six-target CI verification open** |
| F20 | P1 | Updater cannot recognize stable after `1.0.0-rc.1` | `update/service.ts` semver parser | **Fixed with regression tests** |
| F21 | P1 | Upstream status/changelog resolves the OCX repo, not pinned upstream | `upstream/service.ts` | **Fixed with resolution tests** |
| F22 | P0 | Index can ingest OCX/OpenCode private state | `index/builder.ts` missing own-root exclusion | **Fixed; private-root exclusion tested** |
| F23 | P0 | Verification checks inherit full host environment | `quality/runner.ts`, `util/process.ts` | **Fixed; child env allowlist and leak test** |
| F24 | P1 | `config set` bypasses validation; dead controls appear operational | `handlers/ocx/config.ts`, `config.ts` | **Fixed with validation tests** |
| F25 | P1 | Installer/manifest signature chain not enforced | packaging/installers | Open |
| F26 | P1 | Manual handler registration and TUI subprocess command duplication | command specs/patches; `tui.tsx` | Open |

## 9. Baseline evidence

Commands and results recorded for this audit:

```text
bun run check
  verify:separation  passed
  verify:repo        passed across 346 tracked files

bun test --cwd upstream/packages/ocx
  158 pass, 0 fail, 1,400 expectations, 39 files

bun test --cwd upstream/packages/cli test/ocx-contract.test.ts test/ocx-tui.test.ts
  6 pass, 0 fail, 56 expectations

OCX Remote live integration
  1 pass, 0 fail, 46 assertions

Android app unit tests
  ProtocolTest 6 pass
  PairingProofTest 2 pass
  ScreenshotTest 7 pass

ocx version --json       194 ms
ocx doctor --json        328 ms
ocx index status --json  793 ms

host artifact           242 MiB
Android release APK      ~35 MiB
overlay source           ~1.7 MiB
```

Historical evidence retained but not re-run here: index 71/305/1,050-file
benchmarks, voice WER/CER suite, upstream suite environment failures. See
`docs/audit/REGRESSION_BASELINE.md`, `docs/testing/performance-baselines.md`,
and `reports/performance-results.md`. Those documents must be treated as dated
engineering observations, not universal guarantees.

## 10. Security and performance addendum

Two read-only specialist audits expanded the Phase 0 evidence after the first
report draft. Their findings are release blockers where marked P0/P1.

### Pairing identity binding (P0)

- `RemoteRepository.kt:738-813` compares only the server-supplied fingerprint
  string and verifies `serverProof` with the server-supplied `publicKey`.
  `SHA-256(SPKI)` is never recomputed.
- TUI pairing omits the optional `s` key (`ocx/tui.tsx`), and the CLI can omit
  it if `/v1/health` fails. A malicious endpoint can therefore satisfy the
  proof check with its own key while echoing the QR fingerprint.
- Required fix: recompute the fingerprint from the pinned SPKI and reject any
  mismatch; require `s` for non-TLS pairing or pin the key through a trusted
  channel; add a method-level test vector for malicious-key substitution.
- This hotfix must precede M0 feature/CI work. Tunnel TLS reduces exposure but
  is not a substitute for binding.

### Other verified security findings

| Severity | Finding | Evidence / required test |
| --- | --- | --- |
| P0 | Default `chat + approvals` lets a paired phone approve its own host tool request; host confirmation is not required | `store.ts` default scopes; `server.ts` permission reply; threat-model update and approval-policy test |
| P1 | `/events` is routed as `projects` scope but documented as `sessions`; a projects-only device can receive session events | `server.ts` `routeScope` vs event route; scope-matrix test |
| P1 | Policy changes are not retroactive: old device scopes remain; enabling host filesystem instantly broadens existing `files` devices | `server.ts` authorization uses captured `device.scopes`; config reload only updates state; migration/device-scope test |
| P1 | Request bodies are buffered before the 2 MiB limit and before authentication; tunnel traffic makes the pre-auth flood limiter global | `server.ts` `readBody`/flood limiter; pre-auth bounded-body and per-route tests |
| P1 | No SSE per-device cap or backpressure; each stream opens an upstream subscription and unbounded buffer | `server.ts` `proxyEvents`; slow-consumer/cap tests |
| P1 | Invalid/missing device `expiresAt` parses to `NaN` and never expires; `devices.json` writes are non-atomic | `store.ts` `readDevices`; atomic-write and invalid-record tests |
| P1 | Android enables cleartext globally and OkHttp follows redirects; saved base URLs are not revalidated | `AndroidManifest.xml`; network-security and redirect tests |
| P2 | Host folder target is realpath-checked at the parent but the child is created lexically; swap/TOCTOU risk remains | `server.ts` `/host/folder`; symlink/junction race test |
| P2 | Pairing offers can be burned by malformed requests; pending offers have no cap | `server.ts` `pairRequest`; abuse tests |
| P2 | Admin “mode 0600” is printed without a stat and is not enforceable on Windows | `remote.ts` doctor; platform-truthful reporting |

### Performance addendum

- **Index:** each build re-runs seven definition regexes per line plus an
  identifier pass; one `db.run` per symbol/import/FTS/ref without prepared
  statements; rename detection is O(n²) via `parsed.indexOf`; `removedByHash`
  and `changedSince` are dead; truncation retains stale rows; FTS `project_id`
  is unindexed; watch is a full polling scan. This explains the 41 s/1,050-file
  measurement and predicts poor large-repo behavior.
- **Voice:** every transcription starts a new whisper process; project
  vocabulary and code suggestions open the index twice; suggestion comparison is
  Levenshtein against thousands of symbols; benchmark RSS excludes the whisper
  child. A warm engine and a single index read are required before accuracy
  tuning.
- **Android:** `messages(limit=150, order=asc)` truncates to the oldest 150;
  refresh makes 7 calls that re-resolve project/session upstream (~14–21
  upstream requests); reload is not single-flight; 350 ms streaming reloads can
  overwrite newer state; reasoning deltas copy the full list; Markdown/CodeBlock
  reparse per flush; reconnect can duplicate SSE sources.
- **Remote:** catalog cache is global/unbounded with no single-flight; project
  and session lookups are uncached; SSE has no backpressure; no compression or
  ETag; `devices.json` non-atomic.
- **Token/context:** upstream estimates tokens as chars/4, rebuilds long context
  multiple times per step and deep-copies tool schemas; OCX has no token-aware
  context or router code. `models.autoSwitch` is only configuration/display.
- **Artifact hygiene:** `install/bin/` contains 14 copies of ~240 MiB binaries
  (~3.3 GB). This is not a runtime defect but should be cleaned by distribution
  tooling.

### Architecture addendum

The architecture audit found release and ownership defects that are distinct
from the runtime feature gaps:

| Severity | Finding | Evidence |
| --- | --- | --- |
| P0 | Release verification command points at a non-existent root `script/`; packaging calls the verifier without `--release`; build verifies only the host target, not all six | `ocx-release.yml`, `scripts/package.ts`, `scripts/build.ts` |
| P1 | Updater semver parsing treats `1.0.0-rc.1` and `1.0.0` as equal, so the published pre-release cannot discover stable | `overlay/packages/ocx/src/update/service.ts` |
| P1 | `ocx upstream status/changelog` resolves the OCX repo instead of the pinned `upstream/` checkout | `overlay/packages/ocx/src/upstream/service.ts` |
| P0 | Index can ingest OCX/OpenCode private state when the project root contains home/data/config/state paths; the documented exclusion is not implemented in `index/builder.ts` | index builder vs architecture doc |
| P0 | `ocx verify` child checks inherit the full host environment, including provider/CI credentials | `quality/runner.ts`; `util/process.ts` |
| P1 | TUI command families spawn a fresh OCX process with 8 KB output truncation, no cancellation and CLI/TUI behavioral divergence | `ocx/tui.tsx` |
| P1 | Remote auth/integration tests are outside CI; some remote test claims are not backed by Android tests | `.github/workflows/ocx-ci.yml`; Android `ProtocolTest` |
| P1 | Handler registration is manually duplicated across command specs and patches; contract tests check names, not handler coverage | `commands/ocx.ts`, patches 0004/0005/0009 |
| P1 | `config set` persists arbitrary JSON without revalidation; dead controls (`models.autoSwitch`, `security.audit`, `eval.timeoutMs`, `index.include`) look operational | `handlers/ocx/config.ts`, `config.ts` |
| P1 | Installer/manifest signature chain is not enforced; a compromised release base can replace manifest and artifact consistently | installers; release packaging |

These are design/release blockers, not permissions to rewrite upstream. The
roadmap assigns the release-truth fixes to M0, security/index/config fixes to
M1/M2, and only then proceeds to context and routing.

## 11. Phase 0 conclusion

The repository has a viable core and should not be rewritten. The next work
must protect what already works while closing the P0 gaps in this order:

1. Pairing identity-binding hotfix and release-verification truth;
2. baseline/version/CI guardrails;
3. capability, secret, environment-isolation and index privacy boundaries;
4. measurable performance and context architecture;
5. only then adaptive routing, project intelligence, memory learning and
   workflow features.

The implementation plan, file scope, acceptance criteria, rollback strategy and
task breakdown are in [`docs/ROADMAP.md`](../ROADMAP.md). No production code was
changed in this audit.

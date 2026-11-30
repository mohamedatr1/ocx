> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Repository Inventory

Inventory of significant components. "Maturity" uses **verified**, **partial**,
**experimental**, **broken**, **blocked**. Evidence links point to source and
tests; performance/security notes identify observed limits.

| Component | Responsibility | Implementation | Dependencies | Tests | Performance | Security | Coupling | Recommendation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Build/overlay pipeline | Clone/pin upstream, apply OCX patches, build/package | `scripts/upstream.ts`, `scripts/apply.ts`, `patches/` (0019 files), `scripts/build.ts` | Bun, Git, upstream packages | `check` separation/repo/patch/identity gates | host build ~75-180 s observed | pinned commit and signed release path, but current artifact metadata stale | high by design | Keep; enforce clean-checkout identity |
| CLI host / command adapters | Register OCX command tree, parse flags, print JSON/human output | `overlay/packages/cli/src/commands/**`, `src/index.ts` patch | Effect CLI, private upstream `Runtime`/`Spec`, `@opencode/ocx` | 20 CLI/remote tests plus contract suite | startup P50 462-596 ms | argv execution for quality; remote is separate risk | high to upstream internals | Keep; isolate in host adapter |
| OCX services | Config, paths, storage, diagnostics, index, memory, security, quality, models, eval, voice | `overlay/packages/ocx/src/**` | Bun SQLite, minimatch, jsonc-parser, Babel parser | 184 tests pass | local operations generally fast; index scale open | secret scanning/redaction and private-root filters | low upstream coupling | Keep as modular-monolith core |
| Indexing | Enumerate, filter, read/hash, parse symbols/imports/calls, FTS, refs/test links | `src/index/builder.ts`, `symbols.ts`, `query.ts`, `store.ts` | Git, Babel parser, SQLite FTS5 | 47 OCX tests include index deletion/rename/private-root/cap cases | 1k: 3.6 s, 173 MiB; real 8.8k: 444 s, 1.2 GiB | skips symlinks, binaries, sensitive names and private roots | used directly by core context hook | Improve worker/streaming and memory bounds |
| Context/token layer | Retrieve local evidence, budget/pack, estimate tokens/cost, cache | `src/context/*`, `overlay/packages/core/src/plugin/ocx-context.ts`, `ocx-project-store.ts` | SQLite, router policy | context unit tests and synthetic baseline | not latency-measured on representative tasks | untrusted-evidence label, no provider egress of raw secrets | core hook reads OCX schema directly | Improve production path/quality/tokenizer |
| Memory | Project-scoped records, proposals, revalidation, export/import | `src/memory/store.ts`, `learning.ts` | SQLite FTS5 | memory tests | milliseconds in CRUD/search tests | secret rejection, project isolation, review gate | index/project key shared | Keep; add automatic/semantic retrieval only with evidence |
| Verification/quality | Detect ecosystems, execute argv checks, timeout, evidence report | `src/quality/*`, CLI `verify.ts` | Git, subprocess environment allowlist | quality tests plus real project verify evidence | check-dependent; bounded timeout/output | no shell interpolation; safe environment | CLI adapter | Keep; improve impact/evidence provenance |
| Workflow | Durable checkpoints, ownership conflicts, completion gate | `src/workflow/state.ts`, CLI `workflow.ts` | filesystem, git for evidence | workflow unit tests/CLI smoke | not measured | caller-supplied evidence can be spoofed | CLI/state only; not real runner | Improve evidence binding before orchestration claims |
| Security | Secret scanner, redaction, dependency scan, policy profile, audit, sandbox detection, egress | `src/security/*`, `overlay/packages/core/src/plugin/ocx-egress.ts` | OSV only when opted in, OS commands | fuzz/redaction/security tests | scan 205 files quickly; full dependency scan not rerun | see `SECURITY_AUDIT.md` | core hook + CLI | Keep; close remote shell and egress gaps |
| Remote companion | Pairing, signed HTTP/SSE, sessions/files/commands, admin loopback | `overlay/packages/cli/src/remote/*` | OpenCode internal `/api/*`, OpenTunnel, Bun.serve | 20 CLI/remote tests, live interrupt/usage checks | tunnel latency dominates Android UX | ECDSA/nonce/scope/path controls; command shell risk | internal API and service JSON | Isolate behind versioned host API |
| Android client | Pairing, sessions/chat/files/voice/usage UI | `remote/android/app/src/**` | Kotlin/Compose, OkHttp, Keystore | 24 JVM/Robolectric tests | UI server latency; no physical benchmark | Keystore device signing; host FS exposure policy | protocol mirror | Improve cache/render/physical gates |
| Voice | Local capture, whisper.cpp, VAD, normalization, TTS, benchmarks | `src/voice/*`, CLI/TUI handlers | ffmpeg/arecord/parecord, whisper.cpp, optional Piper | 77 focused voice tests recorded; local Windows evidence | RTF 0.2-0.72 on recorded samples | local audio, temp cleanup; no cloud fallback | CLI/TUI | Keep local path; add human corpus |
| Model router/eval | Recommendation, explicit policy, benchmark/eval runner | `src/models/*`, `src/eval/*`, core router hook | model catalog snapshot, provider | recommendation/router/eval tests | eval task 114 s recorded | model choice cannot bypass policy deterministically | core hook | Keep explicit; defer auto-routing claims |
| Release/update | Six-target build, SBOM, checksum/signing, staged update/rollback | `scripts/package.ts`, `src/update/*`, `RELEASING.md`, `overlay/packaging/*` | Bun compile, PowerShell/shell, HTTPS | update validation/activate tests; local Windows evidence | binary 242 MiB; APK 35 MiB | signed local key, strict update manifest | build scripts | Regenerate metadata; public trust remains blocked |
| TUI completion | Ghost text, next-word/next-move suggestions, keymap | `overlay/packages/cli/src/ocx/complete/*`, TUI tests | upstream TUI composer/render tree | 3 TUI + CLI completion tests | not separately measured | local only, no network | internal TUI API | Keep; add dismissal/accessibility |
| Upstream engine | Sessions, providers, tools, permissions, LSP, MCP | pinned `upstream/` | external | upstream suite has environment failures | upstream service observed 401 MB working set | inherited permission limitations | architectural center | Preserve; adapter, do not rewrite |

## Dead code / duplication / hidden coupling

- `docs/architecture.md` and `docs/architecture/OCX_INDEPENDENT_ARCHITECTURE.md`
  describe the boundary; the actual CLI handlers still import private
  `Runtime`, `Spec`, client service and upstream model snapshots.
- `overlay/packages/core/src/plugin/ocx-project-store.ts` duplicates OCX project
  key/root and SQLite schema knowledge that also exists in `@opencode/ocx`.
- The production context path and the benchmark packer are not the same path
  (`docs/intelligence/TOKEN_INTELLIGENCE.md`).
- `workflow done` records evidence supplied by the caller rather than executing
  the evidence command.
- Some documentation claims are stale: remote listener/shell routes, release
  artifact hashes, and tracker status.

No component is recommended for wholesale deletion without a replacement.
`artifacts/` contains stale release metadata and benchmark projects remain in
the default index database; these are data/evidence cleanup, not source removal.

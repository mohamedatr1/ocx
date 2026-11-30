> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# OCX Engineering Audit — Executive Summary

- Audit date: 2026-11-28
- Repository: `F:/ocx-standalone`
- Branch / commit: `main` / `913ae1706355bacfa961a489dfec95bedd5325b7`
- Product: OCX `1.0.0-rc.1`; pinned upstream OpenCode `2.4.1`
- Upstream commit: `6f0514052a3c859894ad01bb14cc14dda1e44b96`
- Host: Windows 11 x64, Bun 1.4.5, Node 24.14.1
- Scope: audit and planning only; no production source changes.

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## Verdict

OCX is a **real, substantial engineering layer**, not a mock or a thin rename of
OpenCode. It has a broad CLI, independent service package, SQLite indexing and
memory, local voice, quality gates, remote/Android control, security controls,
release tooling and an evidence-oriented test culture.

It is **not yet a production-grade independent platform**. The highest-risk
issues are a remote command path that can reach upstream shell interpolation,
stale release artifacts that are not tied to the current source, verification
evidence that can be asserted rather than executed, and cold-index cost of
several minutes and more than 1 GiB RSS on a real repository.

## Confirmed strengths

- Pinned upstream, overlay/patch build with `verify:separation`, patch-ownership
  and version identity gates.
- `@opencode/ocx` services are isolated from upstream imports; CLI/TUI adapters
  are explicit, although still coupled to private host types.
- Current suites pass when run sequentially:
  - OCX services: **184 passed / 0 failed**.
  - CLI + remote: **20 passed / 0 failed**.
  - TUI completion: **3 passed / 0 failed**.
  - Android JVM/UI: **24 passed / 0 failed** in the clean build.
  - `bun run acceptance`: **9 passed**, Android skipped locally, then verified
    separately.
- `bun run check`, `doctor --full` (21 ok, 0 warning/error), license audit
  (18 allowed, 0 review/missing) and secret scan (0 findings in 205 files)
  passed in this environment.
- Index correctness tests cover deletion, rename, private-root exclusion,
  FTS/symbol queries, changed-path refresh and capped enumeration.
- Remote auth has ECDSA request signing, nonce/timestamp validation, single-use
  pairing, scoped capabilities, device expiry/revocation and bounded bodies.

## Critical problems

1. **Remote command execution (P0 security).** The default `chat` scope can call
   `POST /v1/projects/:id/sessions/:sid/command`; the host forwards the command
   to upstream, whose templates can execute `!` shell interpolation without a
   permission prompt. `docs/security/SECURITY_HARDENING.md` labels this an
   accepted risk, while `docs/remote/SECURITY_MODEL.md` still says there is no
   shell route and `docs/OCX_EVOLUTION_AUDIT.md` calls it a release blocker.
2. **Release evidence is stale.** The host binary reports build `dev-usage`;
   `artifacts/SHA256SUMS` contains hash `e75b...` while the current executable
   hashes to `0052...`; `release-manifest.json` names build commit `2d5d376`,
   not the current `913ae17`.
3. **Verification can be asserted.** `workflow done` accepts `--evidence` text
   and `--exit-code` from the caller without executing a command or binding the
   evidence to a commit/diff. A "successful" workflow can therefore be recorded
   without independent proof.
4. **Large-repository indexing remains a resource problem.** The recorded real
   run is **444 s / 1,195,740 KiB** for 8,783 files; the current 1,000-file run
   is **3.6 s / 173,376 KiB**. Parsing and SQLite writes remain serialized, and
   parsed content is retained in memory.
5. **Documentation contradicts implementation** on remote listeners and shell
   access. Architecture claims "no new listener" while remote creates two
   listeners when started; remote docs claim no terminal/shell route while the
   command endpoint is enabled.

## Performance baseline (this host)

| Measure | Observed |
| --- | ---: |
| `version` startup P50 | 462 ms |
| `doctor` P50 | 487 ms |
| `index status` P50 | 596 ms |
| 1,000-file cold index | 3,578 ms |
| 1,000-file update | 710 ms |
| 1,000-file peak RSS | 173,376 KiB |
| Real 8,783-file cold index (recorded, loaded host) | 444,197 ms |
| Real cold peak RSS (recorded) | 1,195,740 KiB |
| Host binary | 242 MiB |
| Android APK | 35 MiB at audit time |

## Maturity by area

| Area | Maturity | Summary |
| --- | --- | --- |
| CLI/TUI surface | Partial | Broad and usable; private upstream adapters and contract-tested command tree. |
| Index | Partial | Correct basics, AST for JS/TS calls; cold scale and memory remain open. |
| Context | Partial | Production hook exists and labels evidence; estimates, not exact tokens; quality unmeasured. |
| Memory | Partial | CRUD/proposals/export/revalidation exist; automatic capture and semantic retrieval are absent. |
| Verification | Partial | Real argv execution and honest statuses; workflow evidence is caller-asserted. |
| Security | Partial / high risk | Strong crypto/scoping and default scopes; remote shell path is a release blocker. |
| Remote/Android | Partial | Good protocol fundamentals; physical/cellular and accessibility gates remain. |
| Voice | Partial | Local whisper path on Windows; Android uses system speech, not local OCX voice. |
| Release | Partial | Signed local artifacts and strict updater; current artifact metadata is stale. |
| Interoperability | Early | No agent adapters beyond the OpenCode host; ports are proposals. |

## Recommended disposition

- **Preserve:** pinned overlay boundary, OCX services, index/memory schemas,
  argv-only quality execution, remote cryptographic core, local voice pipeline.
- **Improve:** cold-index worker/streaming design, context quality/tokenizer,
  verification provenance, Android performance/accessibility, remote audit.
- **Isolate:** upstream imports behind an `ocx-compat-opencode` adapter; remote
  as an optional process; Android as a separate client. Do not create a service
  for every module.
- **Redesign:** none of the core engines wholesale. Replace the integrity model
  for workflow evidence and the cold-index write pipeline incrementally.
- **Remove:** stale claims and stale release metadata; dead benchmark data in the
  default index DB; redundant documentation.
- **Do not build yet:** general plugin marketplace, independent agent runtime,
  semantic memory, multi-agent orchestration, or a sandbox claim before the
  P0/P1 gates.

## Top actions

1. Deny or gate remote command execution behind a separate capability and
   explicit host approval; add interpolation/negative tests.
2. Rebuild and re-sign from the audited commit; regenerate checksums, manifest,
   SBOM and build identity; verify a clean-checkout artifact.
3. Execute or cryptographically bind verification evidence; reject caller-supplied
   exit codes; invalidate evidence on code changes.
4. Reconcile all security/architecture/remote documentation with behavior.
5. Add a bounded indexing architecture (worker/batch extraction, streaming FTS,
   memory cap) and a real-repo performance gate.
6. Make the production context path the benchmarked path; add provider tokenizer
   adapters and task-quality evaluation.
7. Add failure-injection tests for index, DB migrations, update activation and
   remote disconnect.
8. Add an external-repository compatibility corpus and physical Android gate.
9. Remove benchmark projects from the default index DB and verify benchmark
   isolation.
10. Reconcile release claims with the external review gates; no production claim
    until independent review, signing ownership and physical validation exist. Hosted CI is green (`46527195985`).

See `MASTER_ROADMAP.md` for tasks, dependencies, acceptance criteria and
milestones.

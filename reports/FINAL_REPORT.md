# OCX final report — current worktree

Date: 2026-11-27  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`  
Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Host build: `597a1a11fe`  
Host binary SHA-256: `1cfb585f63a8393aa620ded695d3d176a263b2e36f3c0304aeadb81aa54bb560`  
Android release APK SHA-256: `b92e92bd106a8b9a701b66fe7a6e993d9f3be2a1010fe469d37519b0798d8fb7`  
Android AAB SHA-256: `a4fe50b9afcc049a2269bb5bd13da066249d4d3ba3846ad46beab8922dc8d8f5`

## Verdict

**Release candidate; not a 1.0.0 production certification.** The tracker is
**64/69 complete with 5 open tasks**. All five are external gates; no
engineering task remains open in the tracker. The remaining gates require
hosted CI, physical hardware, human recording/review, or an independent
reviewer, and are explicitly listed below.

This report supersedes the older release narrative where it conflicts. The
engineering audit in `engineering/audit/` is the current status source; it
reopened P0/P1 defects, including remote command authorization and the
production context symbol query. The authoritative engineering status for the
next work is [`docs/OCX_EVOLUTION_AUDIT.md`](../docs/OCX_EVOLUTION_AUDIT.md) and
[`docs/OCX_MASTER_TRACKER.md`](../docs/OCX_MASTER_TRACKER.md); 64/69 is not a
production-readiness claim.

Related documents:

- [`docs/audit/COMPLETION_AUDIT.md`](../docs/audit/COMPLETION_AUDIT.md)
- [`docs/PLAN_MISSION.md`](../docs/PLAN_MISSION.md)
- [`docs/RELEASE_SCOPE.md`](../docs/RELEASE_SCOPE.md)
- [`REMOTE_RELEASE_READINESS.md`](../REMOTE_RELEASE_READINESS.md)

## What is implemented and exercised

### Host and local engineering

- Prompt completion with muted ghost text, word/next-word suggestions and
  `Tab`/`Right` acceptance.
- Local SQLite index with symbols, imports, refs, AST-backed JS/TS call edges,
  persisted test links, FTS search, dependency and impact queries; private-root
  exclusion; cancellable changed-path incremental builds.
- Project-scoped memory with provenance, confidence, verification, expiry,
  export/import/delete, and a propose → evaluate → compare → approve/apply or
  reject workflow.
- Durable workflow CLI/TUI: start, checkpoint, complete, integrate, status,
  cancel and resume; ownership conflict rejection and result artifacts.
- Quality verification with changed/staged/impact modes, security/secret gates,
  JSON/Markdown reports and atomic evidence.
- Context retrieval from the local index/memory injected into the real core
  context hook, labelled untrusted, with provider-aware token estimates,
  model-priced input cost and model/price-versioned cache keys.
- Packed-vs-full context baseline: 10 representative engineering queries,
  454 full-context tokens versus an 80-token packed budget, 9/10 required files
  retained (`reports/context-quality-baseline.md`).
- Explicit model routing policy (`model route --apply/--clear`) consumed by the
  core primary model-resolution hook, with benchmark-based quality threshold
  support.
- Provider egress redaction and a system trust boundary in the core plugin.
- Reproducible startup, concurrency, index, context and acceptance benchmarks.
- Strict dependency license audit.

### Remote and Android

- Device-bound signed requests, short-lived single-use pairing, fingerprint/SPKI
  binding, nonce replay rejection, expiry, revocation, rate limits, request/SSE
  caps and audit logs.
- Server-side capability checks for project, session, filesystem, diff,
  approvals and model routes.
- Path traversal, realpath, no-follow host preview and folder-creation checks.
- OpenTunnel and private route modes; Android release APK/AAB signed.
- Android unit, protocol, pairing-proof and screenshot tests pass.
- Emulator validation passed manual pairing, host approval, project loading,
  network-loss recovery, revocation failure and re-pair.
- Physical-phone, cellular and poor real-network validation remains blocked.

## Verification evidence

| Check | Result |
| --- | --- |
| `bun run check` | pass; separation, repository identity and 19-patch ownership |
| Core context/egress tests | 8 pass |
| Memory tests | 10 pass |
| Router tests | 4 pass |
| Index tests | 16 pass; AST calls, test links and changed-path refresh |
| Remote auth/file safety | 8 pass |
| Capability matrix | 3 pass |
| License audit | strict pass; 18 linked packages allowed |
| Acceptance in current tree | pass; 167 OCX tests, egress, fuzz, remote auth/contract, CLI/TUI, completion, index/context baseline |
| Live remote integration | passed 46 assertions in clean runs; intermittent `401 replayed nonce` under repeated host load |
| Android unit/screenshot/protocol | 15 pass |
| Host binary | `597a1a11fe`; `ocx version --json` reports 1.0.0-rc.1 / 2.4.1 |
| Remote health | endpoint reachable; `/health` is auth-gated (401 without a token) |

### Real-repository benchmark

Pinned upstream checkout:

| Metric | Value |
| --- | ---: |
| Eligible/indexed files | 8,783 |
| Symbols | 179,830 |
| Duration | 441.9 s current loaded-host run |
| Peak RSS | 1,195,740 KiB |
| Earlier run | 233.9 s (different code/load; not comparable) |
| Truncated | false |

The build is functional but too slow for the mission target. A 1,000-file
synthetic run measured 1,192 ms build / 839 ms update before the prepared
statement attempt; the later 3,081/1,693 ms run under host load is **not**
presented as a speedup. The changed-path watch avoids rescans while idle but
does not change the cold-build time above.

## Artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Host | `artifacts/ocx-windows-x64/bin/ocx.exe` | build `597a1a11fe` |
| Release APK | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.apk` | signed, SHA-256 above |
| Release AAB | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.aab` | signed, SHA-256 above |
| Checksums | `artifacts/remote-1.0.0-rc.1/SHA256SUMS` | generated |
| Acceptance evidence | `artifacts/acceptance.json`; `reports/clean-worktree-acceptance.md` | current-tree run recorded; clean-checkout CI blocked |
| Context-quality evidence | `reports/context-quality-baseline.md` | 9/10 required files retained |
| License evidence | `reports/license-audit.json` | generated |
| Capability evidence | `reports/capability-matrix.md` | recorded |
| Workflow evidence | `reports/workflow-cli-smoke.md` | recorded |
| Router evidence | `reports/router-policy.md` | recorded |

The Android signing key is project-local and gitignored; it is not an
independent publisher identity.

## Open tasks

All five remaining tracker items are external gates. Their exact blockers and
unblock criteria are recorded in
[`docs/audit/BLOCKED_GATES.md`](../docs/audit/BLOCKED_GATES.md).

1. **Hosted CI execution evidence** — CI definitions and local acceptance pass;
   no GitHub-hosted run or retained run URL/logs in this environment.
2. **Human-verified multilingual voice corpus** — synthetic TTS references only;
   no natural recordings or independent speech review.
3. **Accessibility and Android UX validation** — emulator/protocol/screenshot
   evidence only; no accessibility audit or physical-device reviewer.
4. **Physical-device and cellular validation** — emulator pairing/recovery passed;
   no physical phone, cellular SIM, or accelerated emulator available.
5. **Independent security/speech review and public trust channel** — project-local
   signing key only; no independent reviewer, public key owner, revocation
   service, or trademark/naming review.

No engineering item remains open. Known engineering limits: token counts are
still chars/4 estimates (not provider tokenizers), the context baseline measures
retrieval sufficiency rather than model-answer quality, AST call extraction is
JS/TS-only, test links come from file convention/imports, and changed-path watch
refresh is not a separate thread-worker pool.

## Reproduction

```text
bun run check
bun run acceptance
bun run bench --runs=3 --files=1000 --unsupported=200
bun run context:bench
bun overlay/scripts/context-quality.ts
bun run license:audit --strict
OCX_REMOTE_INTEGRATION=1 bun test --timeout 30000 --cwd upstream/packages/cli test/remote-integration.test.ts
```

Do not publish or describe this build as independently audited, production-
certified, sandboxed or fully physical-device validated.

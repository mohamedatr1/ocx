# OCX final report — current worktree

Date: 2026-11-27  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`  
Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Host build: `e7cf7f30d3`  
Android release APK SHA-256: `d4410655bcc750b1d8d2cb22c7c6ca54bc6ccd42efd5229b3ae84898b28fec7c`  
Android AAB SHA-256: `2008873a1039e9d296f3d02930df12cac5380179f2f77069fb3d2339082b49d2`

## Verdict

**Release candidate; not a 1.0.0 production certification.** The tracker is
**60/69 complete with 9 open tasks**. The remaining items require substantial
runtime work, external CI/hardware, or independent human review and are
explicitly listed below.

This report supersedes the older release narrative where it conflicts. The
authoritative status/evidence documents are:

- [`docs/audit/COMPLETION_AUDIT.md`](../docs/audit/COMPLETION_AUDIT.md)
- [`docs/PLAN_MISSION.md`](../docs/PLAN_MISSION.md)
- [`docs/RELEASE_SCOPE.md`](../docs/RELEASE_SCOPE.md)
- [`REMOTE_RELEASE_READINESS.md`](../REMOTE_RELEASE_READINESS.md)

## What is implemented and exercised

### Host and local engineering

- Prompt completion with muted ghost text, word/next-word suggestions and
  `Tab`/`Right` acceptance.
- Local SQLite index with symbols, imports, refs, FTS search, dependency and
  impact queries; private-root exclusion; cancellable incremental builds.
- Project-scoped memory with provenance, confidence, verification, expiry,
  export/import/delete, and a propose → evaluate → compare → approve/apply or
  reject workflow.
- Durable workflow CLI/TUI: start, checkpoint, complete, integrate, status,
  cancel and resume; ownership conflict rejection and result artifacts.
- Quality verification with changed/staged/impact modes, security/secret gates,
  JSON/Markdown reports and atomic evidence.
- Context retrieval from the local index/memory injected into the real core
  context hook, labelled untrusted, with provider-aware token estimates and
  versioned cache keys.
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
| `bun run check` | pass; separation, repository identity and 15-patch ownership |
| Core context/egress tests | 8 pass |
| Memory tests | 10 pass |
| Router tests | 4 pass |
| Index tests | 8 pass with extended timeout |
| Remote auth/file safety | 8 pass |
| Capability matrix | 3 pass |
| License audit | strict pass; 18 linked packages allowed |
| Clean-worktree acceptance | pass; 167 OCX tests, egress, fuzz, remote auth/contract, CLI/TUI, completion, index/context baseline |
| Live remote integration | passed 46 assertions in clean runs; intermittent `401 replayed nonce` under repeated host load |
| Android unit/screenshot/protocol | 15 pass |
| Host binary | `e7cf7f30d3`; `ocx version --json` reports 1.0.0-rc.1 / 2.4.1 |
| Remote health | HTTP 200 on the current tunnel |

### Real-repository benchmark

Pinned upstream checkout:

| Metric | Value |
| --- | ---: |
| Eligible/indexed files | 8,775 |
| Symbols | 179,693 |
| Duration | 233.9 s |
| Truncated | false |

The build is functional but too slow for the mission target. A 1,000-file
synthetic run measured 1,192 ms build / 839 ms update before the prepared
statement attempt; the later 3,081/1,693 ms run under host load is **not**
presented as a speedup.

## Artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Host | `artifacts/ocx-windows-x64/bin/ocx.exe` | build `e7cf7f30d3` |
| Release APK | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.apk` | signed, SHA-256 above |
| Release AAB | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.aab` | signed, SHA-256 above |
| Checksums | `artifacts/remote-1.0.0-rc.1/SHA256SUMS` | generated |
| Acceptance evidence | `reports/clean-worktree-acceptance.md` | recorded |
| License evidence | `reports/license-audit.json` | generated |
| Capability evidence | `reports/capability-matrix.md` | recorded |
| Workflow evidence | `reports/workflow-cli-smoke.md` | recorded |
| Router evidence | `reports/router-policy.md` | recorded |

The Android signing key is project-local and gitignored; it is not an
independent publisher identity.

## Open tasks

1. Hosted CI execution evidence for the acceptance/clean-checkout gate.
2. Exact provider token/cost accounting and a real-task quality comparison
   against full context.
3. Quality/tool-reliability gate is now required before applying a route; full default routing remains disabled.
4. AST/call-graph/test-relationship indexing for supported languages.
5. Bounded incremental indexing that meets the real-repository target.
6. Human-verified multilingual/Arabic code-switch voice corpus and uncertainty
   measurement.
7. Complete accessibility, command-palette/diff/activity and Android UX
   validation.
8. Physical-device/cellular and poor-network validation.
9. Independent security/speech review.
10. Public signed channel/key rotation/revocation and trademark/naming checks.

## Reproduction

```text
bun run check
bun run acceptance
bun run bench --runs=3 --files=1000 --unsupported=200
bun run context:bench
bun run license:audit --strict
OCX_REMOTE_INTEGRATION=1 bun test --timeout 30000 --cwd upstream/packages/cli test/remote-integration.test.ts
```

Do not publish or describe this build as independently audited, production-
certified, sandboxed or fully physical-device validated.

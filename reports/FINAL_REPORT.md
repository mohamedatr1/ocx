# OCX final report — current release build

Date: 2026-11-28  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`  
Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Host build: `a08e1b0a38`  
Host binary SHA-256: `c646426f57d360997ff52d8801e8d2fe13af559d01bd600ce444f7817759527f`  
Android release APK SHA-256: `b92e92bd106a8b9a701b66fe7a6e993d9f3be2a1010fe469d37519b0798d8fb7`  
Android AAB SHA-256: `a4fe50b9afcc049a2269bb5bd13da066265d4d3ba3846ad46beab8922dc8d8f5`

## Verdict

**Release candidate; final status INTERNAL VALIDATION READY, not a 1.0.0 production certification.** See `docs/engineering/OCX_FINAL_REVIEW.md`.

The tracker is **64/69 complete with 5 externally blocked gates**. The historical
count is not an engineering-completeness claim. Engineering work still open:
further transaction/FTS optimization, bundled-artifact dependency proof, an
external production agent, and OS-level fault injection. The remaining external
gates need hosted CI evidence, physical hardware, human recordings, or independent
review. P7 is explicitly
blocked on those inputs; P8 is the local TUI UX follow-up and is implemented
without a physical Android or independent UX claim.

This report supersedes older release narratives. **Post-RC source note:** the
current code `a08e1b0a` contains the index-memory-lifetime fix, full-build memory
journal, watch-invalidation fix, dependency reachability/license policy, HTTP/SSE
protocol adapter and acceptance-evidence version 2. Six targets were rebuilt from
`a08e1b0a38` (post-RC code plus docs) with the low-memory build fallback and
identity-verified.
See `POST_RC_STABILIZATION_REPORT.md`. The engineering audit in
`engineering/audit/` is the status source.

Related documents:

- [`docs/OCX_EVOLUTION_AUDIT.md`](../docs/OCX_EVOLUTION_AUDIT.md)
- [`docs/OCX_MASTER_TRACKER.md`](../docs/OCX_MASTER_TRACKER.md)
- [`docs/PLAN_MISSION.md`](../docs/PLAN_MISSION.md)
- [`engineering/audit/P7_PROGRESS.md`](../engineering/audit/P7_PROGRESS.md)
- [`engineering/audit/P8_PROGRESS.md`](../engineering/audit/P8_PROGRESS.md)
- [`REMOTE_RELEASE_READINESS.md`](../REMOTE_RELEASE_READINESS.md)

## Implemented and exercised

### Prompt and TUI

- Local ghost-text word/next-word completion and next-move prompts; `Tab`/`Right`
  acceptance; `/complete` controls.
- TUI command palette (`Ctrl+K`, `Ctrl+P`), branded title/logo/palette.
- Accessible text mode: `OCX_TUI_ACCESSIBLE=1`; `/voice stop` keyboard path.
- `/ocx activity` text timeline: recent audit events and workflow checkpoints,
  with secret-free projection and empty-state recovery.
- Failed TUI commands point to `/ocx doctor`.

### Index, context and models

- Local SQLite index with symbols, imports, refs, AST-backed JS/TS call edges,
  persisted test links, FTS search, dependencies, impact and explain.
- Full rebuilds use a temporary database, integrity/completion validation and
  one-generation atomic activation; active index is retained on failure.
- Changed-path refresh and private-root exclusion.
- Packed-vs-full context baseline: 454 full tokens vs an 80-token budget; 9/10
  required files retained (`reports/context-quality-baseline.md`).
- Provider-aware token estimates and model-priced context accounting.
- Explicit model routing (`ocx model route --apply/--clear`) consumed by the
  core model-resolution hook; automatic switching stays off.

### Memory validated learning

- Observe → propose → evaluate → compare → approve/reject → apply.
- Compare is read-only and checks existing memories plus competing proposals.
- Provenance, confidence, project scope, expiry, review notes and history.
- Export v2 includes memories, proposals and revalidations; import accepts v1/v2
  memory records and does not overwrite duplicates.
- Deletion removes memory FTS rows and revalidation history.
- Secret scanning is applied before persistence and revalidation.

### Workflow and orchestration

- Durable workflow CLI/TUI: start, list, status, checkpoint, done, integrate,
  cancel, resume.
- File ownership conflicts rejected before checkpoints and before external runs.
- `workflow/runner.ts`: bounded attempts, retry delay, no-progress/failure stop,
  host cancellation, adapter cleanup and checkpoint status.
- `ocx workflow run ID --agent codex --yes` executes the experimental Codex CLI
  adapter only after explicit approval; it never commits or resets.
- Failed external runs are reported as failed, not masked.

### Security and capabilities

- Fine-grained capabilities including `fs.read`, `fs.write`, `fs.delete`,
  `shell.exec`, `network.fetch`, `session.control` and `model.switch`.
- Method-aware route checks: DELETE needs `fs.delete`; writes need `fs.write`;
  commands need `command.execute` plus `shell.exec`.
- `files` does not grant deletion; the separate `delete` scope is non-default.
- Checks run after device signature, nonce, host-policy scope and capability
  validation.
- Project filesystem is the default; host access is explicit. Folder creation
  rechecks realpath; previews use `O_NOFOLLOW` and sensitive-path filters.

### Remote and Android

- Device-bound signed requests, single-use pairing, fingerprint/SPKI binding,
  nonce replay rejection, expiry, revocation, rate limits and audit logs.
- OpenTunnel/private modes; signed APK/AAB.
- Android unit/protocol/pairing/screenshot tests pass.
- Emulator pairing, host approval, project load, network-loss recovery,
  revocation failure and re-pair were exercised.

## Verification evidence

| Check | Result |
| --- | --- |
| `bun run check` | pass; separation, identity and 22-patch ownership |
| Release identity | 6 artifacts verified against `a08e1b0a38` (low-memory build fallback) |
| TUI tests | 4 pass |
| Memory tests | 15 pass |
| Workflow/ports tests | 11 pass |
| Remote capability contract | 7 pass |
| Full acceptance | pass on clean code `a08e1b0a`; 263 OCX tests; Android SKIPPED |
| Core context/egress tests | 8 pass |
| Router tests | 4 pass |
| Index tests | 28 pass |
| Task graph tests | 6 pass |
| License audit | strict pass; 18 linked packages allowed |
| Android unit/screenshot/protocol | 15 pass |
| Host binary | `ocx version --json` reports 1.0.0-rc.1 / 2.4.1 / build `a08e1b0a38` |

### Real-repository benchmark

| Metric | Value |
| --- | ---: |
| Eligible/indexed files | 8,809 |
| Symbols | 180,238 |
| Duration | 63.6 s full rebuild with MEMORY journal; 112.3 s prior WAL/source |
| Peak RSS | 1,029,072 KiB after the lifetime fix (earlier run) |
| Historical run | 441.9 s / 1,195,740 KiB (different load/code; not comparable) |
| Truncated | false |

The build is substantially faster than the WAL baseline but still dominates cold
startup; the SQLite transaction/FTS path remains the largest cost. The 1,000-file
synthetic benchmark is not a substitute for the real-repository result.

## Artifacts

| Artifact | Path | Status |
| --- | --- | --- |
| Host | `artifacts/ocx-windows-x64/bin/ocx.exe` | build `a08e1b0a38`, SHA-256 above |
| Release APK | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.apk` | signed |
| Release AAB | `artifacts/remote-1.0.0-rc.1/ocx-remote-1.0.0-rc.1.aab` | signed |
| Checksums | `artifacts/remote-1.0.0-rc.1/SHA256SUMS` | generated |
| Context quality | `reports/context-quality-baseline.md` | 9/10 required files retained |
| License audit | `reports/license-audit.json` | generated |
| Capability matrix | `reports/capability-matrix.md` | recorded |
| Workflow smoke | `reports/workflow-cli-smoke.md` | recorded |

The Android signing key is project-local and gitignored; it is not an
independent publisher identity.

## Engineering gaps

- Transaction/refs remain the largest cold-build cost (~35 s of 63.6 s).
- No OS-kill/disk-full fault injection for activation; file-state recovery tests exist.
- No bundled-artifact import graph for dependency reachability.
- HTTP/SSE adapter has no external production vendor.
- No OS sandbox.

## Open external gates

1. **Hosted CI execution evidence** — CI definitions and local checks pass; no
   retained GitHub-hosted run for this final worktree.
2. **Human-verified multilingual voice corpus** — synthetic SAPI/Piper only; no
   natural English/French/Algerian Arabic/code-switch recordings or independent
   speech review.
3. **Accessibility and Android UX validation** — terminal accessibility improved;
   no independent accessibility audit or physical Android UX review.
4. **Physical-device/cellular validation** — emulator only; no physical phone,
   cellular SIM, Keystore lifecycle or poor-network run.
5. **Independent security/speech review and public trust channel** — project-local
   signing key; no independent reviewer, key owner, revocation service or
   trademark/naming review.

Additional documented limits:

- Token counts are conservative estimates, not provider tokenizers.
- The context baseline measures retrieval sufficiency, not model-answer quality.
- AST call extraction is JS/TS-only; other languages use heuristic symbols.
- Watch refresh is not a separate thread-worker pool.
- Dependency reachability/license policy is implemented conservatively; it is
  not an import graph from the bundled artifact.
- A generic HTTP/SSE protocol adapter is conformance-tested, but no external
  production vendor is verified.
- Full rebuilds use MEMORY journal only in the temporary database; activation is
  validated and previous-generation recovery exists. OS-level kill/disk-full
  fault injection is not implemented.
- P6 `fs.delete` is enforced in the capability matrix but no remote deletion
  route is exposed.
- P7 human corpus and P8 responsive Android work are explicitly blocked/deferred.

## Reproduction

```text
bun run check
bun run verify:release
bun test --cwd upstream/packages/ocx src/memory src/workflow src/ports
bun test --cwd upstream/packages/cli test/remote-contract.test.ts test/ocx-tui.test.ts
bun run acceptance
bun overlay/scripts/context-quality.ts
bun run license:audit --strict
```

Do not publish or describe this build as independently audited,
production-certified, sandboxed, or fully physical-device validated.

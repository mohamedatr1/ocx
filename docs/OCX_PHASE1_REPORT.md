> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 1 — Boundary and Safety Remediation

- Date: 2026-11-27
- Status: **COMPLETE for the Phase 1 boundary/safety scope**; remaining items listed below are Phase 3/7 work or explicitly unsupported native-build targets
- Source baseline: `08820fc3bb` + Phase 1 changes
- Host build: `dbf694de24`
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

- Historical phase source: `414e9610c8`; measurements/build ids below are historical Phase snapshots.
## Landed changes

### 1. Remote command execution disabled (P0)

`POST /v1/projects/:p/sessions/:s/command` now returns `403
remote_commands_disabled` instead of forwarding command text to upstream
command-template evaluation. This closes the host-shell interpolation path from
the remote companion. Normal prompts remain available.

Evidence:

- `overlay/packages/cli/src/remote/server.ts`
- `overlay/packages/cli/test/remote-contract.test.ts`
- live `OCX_REMOTE_INTEGRATION=1` test now expects 403 and passes 46 assertions
- `docs/remote/API_COMPATIBILITY.md`, `docs/remote/README.md`

This was a deliberate safety regression at the time. The later command feature
was moved behind the explicit non-default `commands` scope; `chat` alone no
longer reaches the command route. See `docs/security/SECURITY_HARDENING.md`.

### 2. Production context retrieval fixed (P0)

- `symbol_fts` no longer queried for a nonexistent `line` column; symbols now
  join `files` and `symbols` and return the real line.
- Core resolves a session root to the indexed git-root project instead of
  hashing a subdirectory.
- Cache invalidation includes `index.db-wal`, `-shm` and `-journal`.
- Index/memory query errors are logged instead of silently swallowed.
- Tests cover symbol evidence and subdirectory-root retrieval.

Files: `overlay/packages/core/src/plugin/ocx-context.ts`,
`overlay/packages/core/test/ocx-context.test.ts`.

### 3. Index watch deletions fixed (P0)

`changedFiles` now requests `ACMRD` for unstaged and staged diffs; deleted paths
reach the refresh builder and are removed. A git fixture test verifies a
tracked deletion appears.

Files: `overlay/packages/ocx/src/util/git.ts`,
`overlay/packages/ocx/src/util/git.test.ts`.

### 4. Benchmark isolation fixed (P1)

`scripts/bench.ts` now runs every child with `OCX_HOME` inside the temporary
fixture. A 100-file run left **0** `ocx-bench-*` projects in the user index DB.
The 17 previously accumulated fixture projects were removed.

### 5. Remote file and egress hardening (partial)

- CLI root help no longer contains the malformed `OCX ظ¤` description.
- Project `/file` previews now reject sensitive paths (`.env*`, keys,
  credentials, SSH/AWS/GnuPG state) with `sensitive_file`; file list/read events
  are written to the remote audit log.
- Core egress rules now include AWS secret-key, Slack webhook, Stripe test and
  environment-secret patterns; test coverage added.
- Approval-bearing SSE events are filtered from devices without the `approvals`
  scope; host file previews reject sensitive paths and are audited.
- Remaining for Phase 7: fail-closed policy for compressed/unsupported egress
  bodies and broader rule/parity coverage.

### 6. Resource and native partial fixes

- Index reads are capped at 512 MiB total per build; excess files are skipped
  and the result is marked truncated. This is a guard, not the final worker/
  streaming design.
- `OCX_NATIVE=1` skips the core OCX plugin (redaction/context/router), suppresses
  OCX TUI plugins, restores upstream `/pair`, and restores the upstream
  block-art logo. A plain build made from the patched source without
  `OCX_NATIVE=1` still carries OCX branding; native parity remains **PARTIAL**
  until a separate native build target exists.

## Verification

| Check | Result |
| --- | --- |
| `bun run acceptance` | pass: static, OCX unit, egress, fuzz, remote auth/contract, CLI/TUI, completion, index/context baseline |
| Core context tests | 3 pass, including symbol line + subdirectory project |
| Index/git/context tests | 20 pass |
| Remote contract/auth | 16 pass; approval-event classification tested |
| Live remote integration | 1 pass, 46 assertions; command returns 403 |
| Typechecks | core, OCX and CLI clean |
| Benchmark isolation | 0 fixture projects left in default DB |
| Egress tests | 7 pass; AWS/Slack/Stripe/env rules |
| OCX service import gate | pass; no upstream imports in `@opencode/ocx` |
| License audit | 18 allowed |

## Still open after this slice

- Phase 3: worker/phase timing for indexing and a measured resource cap.
- Phase 7: fail-closed compressed/unsupported egress body policy and broader
  canonical rule parity.
- Native build target: `OCX_NATIVE=1` restores upstream behavior; a plain build
  from patched source is explicitly an OCX build, not a native artifact.
- Phase 8/9: TUI accessibility/dismissal, Android voice/a11y and external gates.

Phase 1 is closed for its boundary/safety scope; Phase 2 has started with
versioned ports (`overlay/packages/ocx/src/ports/contracts.ts`) and the
`verify:imports` service-boundary gate.

# OCX Phase 1 — Boundary and Safety Remediation

- Date: 2026-11-27
- Status: **IN PROGRESS** — P0 fixes landed; native/build and remaining security hardening are not fully closed
- Source baseline: `08820fc3bb` + Phase 1 changes
- Host build: `1cff0f51e8`
- Audit: [`OCX_EVOLUTION_AUDIT.md`](OCX_EVOLUTION_AUDIT.md)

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

This is a deliberate safety regression: host command execution stays disabled
until a host-approved, interpolation-free command API exists.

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
- Remaining: SSE project/scope filtering, fail-closed policy for unsupported
  egress bodies, host-mode file policy, and broader audit coverage.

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
| Remote contract/auth | 16 pass |
| Live remote integration | 1 pass, 46 assertions; command returns 403 |
| Typechecks | core, OCX and CLI clean |
| Benchmark isolation | 0 fixture projects left in default DB |
| License audit | 18 allowed |

## Still open after this slice

- Canonical egress rules now include the critical AWS/Slack/Stripe/env forms;
  broader rule parity and fail-closed body policy remain.
- Remote project file reads now block sensitive paths and audit list/read; SSE
  scope/project filtering and host-mode policy remain.
- A separate plain-native build target/guard; `OCX_NATIVE=1` restores logo/`/pair` and skips OCX hooks/plugins, but a plain build remains OCX-branded.
- Real worker pool/phase timings for indexing; 512 MiB cap needs a test and
  measurement.
- Token accounting still chars/4; production path benchmark alignment.
- TUI accessibility/dismissal, Android voice/a11y, human/external gates.

Phase 1 is not declared complete. The next safe slice is SSE project/scope
filtering, host-mode file policy and broader egress parity, then the native build
target decision.

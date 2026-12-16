> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, **INTERNAL VALIDATION READY — not production ready**. Canonical evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Test strategy

## Principles

- Test actual implementation paths; do not duplicate production logic in tests.
- A skipped or timed-out check is never a pass.
- Unit tests for parsers, redaction, paths, WAV, scoring and update validation.
- Integration tests against temporary SQLite databases and temporary project fixtures.
- CLI contract tests for command preservation and the `update` collision.
- Security tests assert that fixture secrets never appear in output.
- No real API keys are required in CI.

## Commands

```sh
# OCX services
cd packages/ocx
bun test --timeout 60000

# CLI contract
cd packages/cli
bun test test/ocx-contract.test.ts

# Types
bun run --cwd packages/ocx typecheck
bun run --cwd packages/cli typecheck

# Full repository checks (may fail for environment reasons; see baseline)
bun run lint
bun run typecheck
```

## Test layers

1. **Unit**: paths, config JSONC, redaction, secret rules, ignore matching, symbol extraction, WAV conversion, code-aware suggestions, model scoring, update manifest validation, filesystem containment, audit redaction.
2. **Integration**: index build/update/query on a fixture; memory CRUD/search/isolation; quality detection/execution; profile install/uninstall; eval harness with an injected fake agent; doctor.
3. **Contract**: native commands preserved, OCX families added, `update` ownership, native escape hatch, security subcommands.
4. **End-to-end**: built binary on Windows (version, help, index, memory, secrets, verify, profile, native, voice engine/model/transcription/microphone/Piper, model list/recommend/benchmark, real evaluation task, local HTTPS update stage/activate/rollback). Cross-platform execution, OS sandbox, live OSV and independent review remain manual/CI items.

## Baseline failures

The upstream CLI suite on the Windows build host has five environment-sensitive failures and one error (askpass/service/PTY timeouts, path rendering). The web app typecheck fails because the checkout has no symlink privilege. These are classified in `docs/baseline/baseline-tests.md`; they are not OCX regressions.

## Evidence

Commands, exit codes and excerpts are recorded in `reports/test-results.md`. Do not claim "all tests passed" without that evidence.

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 7 — Security Engine Start

- Date: 2026-11-28
- Status: **IN PROGRESS** (core controls landed)
- Historical phase build: `414e9610c8`; measurements may predate later fixes

## Landed

| Control | Implementation | Evidence |
| --- | --- | --- |
| Named permission profiles | Read Only, Project Write, Controlled Shell, Full Access | `security/profile.ts`, profile tests |
| Baseline catastrophic denies | every profile retains destructive shell denies | `profileHasBaseline` tests |
| Remote command shell path | disabled with `remote_commands_disabled` | live remote integration 46 assertions |
| Sensitive remote previews | `.env`/keys/credentials/SSH/AWS/GnuPG paths rejected and audited | remote server + sensitive-path policy |
| Approval SSE filtering | approval-bearing events require `approvals` scope | remote contract test |
| Canonical egress rules | AWS secret-key, Slack, Stripe test and env-secret coverage | core egress tests |
| Fail-closed compressed text | compressed JSON/text request bodies are rejected instead of passed unredacted | core egress test |
| Method-aware capabilities | `fs.read/write/delete`, `shell.exec`, `session.control`, `model.switch`; `files` cannot delete | `remote-contract.test.ts` |
| Non-default delete scope | file deletion requires the explicit `delete` scope, absent from default pairing | capability tests |
| Canonical secret scanner | local fingerprints/redaction; no values in output | existing security tests |
| Sandbox honesty | no OS sandbox claim | security docs/status |

## Still open

- Dependency reachability/license policy.
- Structural prompt-injection separation beyond instruction text.
- Full remote event/project isolation and hosted live-authorization coverage.
- OS-level sandbox backend; capability detection is not isolation.
- Independent security review and public trust channel remain external gates.

No security certification is claimed.

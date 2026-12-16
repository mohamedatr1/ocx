# OCX Weakness Register

Status: current for OCX `1.0.0` / OCX Remote `1.0.0` (2026-12-16). Historical
fixed items and open engineering weaknesses are retained; items marked
"scope boundary" are explicit production support limits, not hidden claims.
Baseline details: `BASELINE.md`; remote review findings and fixes:
`REMOTE_SECURITY_AUDIT.md`.

## Fixed in earlier passes

| ID | Domain | Severity | Weakness | Fix | Regression evidence |
| --- | --- | --- | --- | --- | --- |
| W1 | Verification | High | Tree identity ignored untracked file contents; an edit to an untracked file could leave evidence current. | Include bounded untracked contents and use `git diff HEAD` for staged+unstaged tracked changes. | `quality/verification.test.ts` |
| W2 | Reliability | High | `classifyFailure` treated `TimeoutError` as cancellation, so timeouts were not retried. | Timeout is transient; abort remains cancelled. | `workflow/retry.test.ts` |
| W3 | Provider | Medium | HTTP 408/425 classified as unknown permanent failures. | Normalize both to retryable `timeout`. | `ports/provider-errors.test.ts` |
| W4 | Completion | High | A task could be marked complete with no evidence/explanation and counted graph-ready. | Complete requires explicit limitation; limitations make graph readiness false. | `workflow/task-graph.test.ts` |
| W5 | Scheduling | High | Task graph had no cancelled state. | Terminal `cancelled` state and cascading cancel; CLI action. | `task-graph.test.ts` |
| W6 | Persistence | Medium | Older persisted task graphs lack new fields. | `loadWorkflow` normalizes without rewriting history. | workflow tests |
| W7 | Scheduling | High | Cancelling parent left dependents schedulable. | Cascade to transitive dependents; refuse terminal targets. | `task-graph.test.ts` |
| W8 | Runner | High | Adapter events could be consumed after host cancellation. | Runner ignores events once abort set. | `runner.test.ts` |
| W9 | Retry | High | Transient retries could repeat non-idempotent work. | `idempotent:false` stops with explicit reason. | `retry.test.ts`, `runner.test.ts` |
| W10 | Security | High | Child process env inherited ambient secrets. | `AuthorizedExecutor.exec` applies `safeEnvironment`. | `authorization.test.ts` |
| W11 | Sandbox | High | Linux/macOS plans allowed too much by default. | Linux mounts runtime/system RO + workspace; macOS denies by default; Windows fail-closed. | `sandbox-runner.test.ts` |
| W12 | Verification | High | Large untracked files skipped by metadata, allowing same-size edits to evade identity. | Stream-hash untracked files; fail closed above limit. | `verification.test.ts` |
| W13 | Remote | High | Pairing lookup/first-offer bug, status token exposure, tunnel address bucket, unclosed streams after revoke, signing duplication. | Fixed in original Remote audit R-01…R-07. | `REMOTE_SECURITY_AUDIT.md` |
| W14 | Remote | High/Medium | Companion and Android review findings: pre-auth body buffer, SSE expiry/policy staleness, pairing-disable bypass, unbounded preview, symlink sensitive bypass, host credential leak, unresponsive live companion offline revoke, address-collapsed pairing buckets, swallowed reload failure, reusable poll token, stream-cap race, restart replay, stale-PID kill; Android cleartext label bypass, cross-session event misattribution, connection-switch race, one-tap Always, notification detail leak, plaintext draft fallback, deep-link injection, stale approvals, wrong-host notification fallback, malformed JSON crash, pairing cancel race, cold-start deep-link. | All fixed with regression coverage in OCX Remote 1.0.0. | `REMOTE_SECURITY_AUDIT.md` §3–§4; `remote-auth.test.ts`; Android test classes |

## Current open items / scope boundaries (1.0.0)

| ID | Domain | Severity | Weakness / boundary | Status & required work | Acceptance |
| --- | --- | --- | --- | --- | --- |
| W15 | Security | Critical for untrusted-code use | No verified OS-level sandbox (Windows Job/AppContainer, Linux namespaces/seccomp, macOS sandbox). | **Non-claim / scope boundary**: production supports trusted local workflows with explicit approvals; high-risk execution fails closed where no backend exists. Unrestricted untrusted execution requires an external VM/container or new backend. | Adversarial per-OS escape tests |
| W16 | Filesystem | High | Path validation uses canonical/realpath checks; handle-based TOCTOU/hardlink/reparse race safety not proven across OSes (mitigated with `O_NOFOLLOW` where available and post-mkdir realpath recheck). | Open residual for race-free filesystem guarantees. | Handle-relative operations + race harness |
| W17 | Network | High | Direct DNS-to-socket pinning is tested; proxy-aware destination enforcement is fail-closed (proxies rejected), not a CONNECT proxy implementation. | Scope boundary: direct egress pinned, proxy env rejected. | Full proxy/CONNECT + IPv4/IPv6/redirect matrix if support added |
| W18 | Taint | High | Prompt-injection provenance/taint is not a complete authority model; explicit approvals and capability policy are the boundary. | Open research item; multi-step adversarial fixtures. | Untrusted content cannot expand authority |
| W19 | Context | High | Retrieval quality measured on fixtures, not a real-repository benchmark with known relevant files. | Open post-1.0 backlog. | Pinned real-repo retrieval corpus + recall/precision/token metrics |
| W20 | Performance | Medium | No current real-repository end-to-end benchmark; synthetic indexing fixtures and owner real-use validation only. | Open post-1.0 backlog; no broad scale claim. | Pinned small/medium/large fixtures + p50/p95/RSS/token |
| W21 | Provider | High | No live contract validation for supported external providers; local conformance only. | Explicit non-claim; users supply their own credentials. | Authorized live contract tests or explicit NOT VERIFIED per provider |
| W22 | Verification | High | No third-party independent human security/quality review of OCX core; independent internal remote reviewer pass and owner validation are recorded. | Third-party external audit not claimed. | Independent evidence attached |
| W23 | Android | — | Physical/cellular/voice validation previously missing. | **Closed**: owner field validation passed 2026-12-16 (`docs/remote/PHYSICAL_VALIDATION.md`). | Physical-device evidence (owner attestation recorded) |
| W24 | Voice | High | No consent-based human multilingual corpus scoring (English/French/Algerian Arabic/code-switch). | Owner real-voice validation passed; formal WER/CER corpus is an explicit non-claim. | Human corpus + independent scoring |
| W25 | Release | High | Project-local signing key has no third-party public identity/attestation. | Custody, rotation and revocation procedure documented (`docs/release-signing.md`, `docs/remote/RELEASE.md`); owner configures GitHub signing secrets; no public-CA claim. | Public trust/rotation record |
| W26 | Hosted CI | High | Current 1.0.0 commit has not yet run hosted CI (local gates pass). | Workflows ready; run occurs when owner publishes the public repository and pushes/tags. | Green hosted run tied to exact commit |
| W27 | Branding | Medium | User-facing legacy names in some historical docs. | User-facing OCX/engine naming completed in earlier branding pass; internal upstream identifiers stay to preserve overlay. | Branding audit |
| W28 | Licensing | High | Four bundled license expressions were unclassified. | Classified with notices (CC-BY-4.0, CC-BY-3.0, MIT AND LGPL-2.1-or-later); proprietary Anthropic SDK excluded from OCX bundles by patch 0030; no independent legal opinion claim. | Signed legal review if enterprise procurement requires |

## Non-goals

- Do not replace the upstream engine.
- Do not claim a sandbox that is not enforced by the OS.
- Do not convert blocked external gates into local passes.
- Do not optimize benchmark scores by hardcoding tasks.
- Do not claim third-party certification, formal multilingual WER/CER or live
  vendor certification beyond the recorded owner validation and internal review.

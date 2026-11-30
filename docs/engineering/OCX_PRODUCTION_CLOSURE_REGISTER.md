# OCX Production Closure Register

Date: 2026-11-30  
Source baseline: artifact `251b3d9a40`; exact acceptance `251b3d9a40`; current
worktree is docs-only after the hosted CI run at `4b9aaacf19`.

Status: **NOT PRODUCTION READY**. This register does not downgrade partials.

| ID | Phase | Subsystem | Severity | State | Evidence / work remaining | Release impact |
| --- | --- | --- | --- | --- | --- | --- |
| PC-01 | 3 | OS sandbox | High | RESTRICTED/FAIL-CLOSED | No verified backend on the tested Windows host; `runSandboxed`/`workflow task verify --sandbox` refuses host fallback. Linux/macOS wrappers unverified. | Blocks production support for untrusted execution; high-risk path is restricted. |
| PC-02 | 3 | Windows path TOCTOU/hardlinks | High | PARTIAL | Canonical root/junction/UNC tests exist; `O_NOFOLLOW`/handle-race/hardlink origin not complete. | Blocks claims of race-free Windows filesystem authorization. |
| PC-03 | 3 | Prompt injection taint | High | PARTIAL | Authorizer/fixtures exist; no end-to-end taint from every repo/tool/remote string to every tool call. | Blocks unrestricted untrusted-content autonomy. |
| PC-04 | 3 | DNS/proxy policy | High | **FIXED LOCALLY (direct); PROXY FAIL-CLOSED** | Direct validated-address socket pinning; controlled test; proxy env is rejected rather than allowed unvalidated. | Direct egress covered; proxy/CONNECT support not claimed. |
| PC-05 | 3/7 | Remote authorization | High | PARTIAL | Replay/revocation/scopes/capabilities tested; independent remote audit and physical Android absent. | Remote is preview/blocked for production. |
| PC-06 | 5 | Independent review | High | BLOCKED | No independent human security/quality review. Local review aid only. | Production promotion blocked. |
| PC-07 | 9 | Real disk-full/fsync | High | PARTIAL | ENOSPC injection + 10 SIGKILL phases; no real disk-full volume or every rename/fsync. | Crash claim limited to tested states. |
| PC-08 | 8/6 | Performance/UI evidence | Medium | PARTIAL | Synthetic budgets and TUI widths; real-repo p50/p95 and human visual/accessibility review absent. | No universal performance/UI claim. |
| PC-09 | 10 | License unknowns | Medium/High | OPEN | Four bundled unknown/review licenses (`@anthropic-ai/claude-agent-sdk`, `@opentui/core-*`, `caniuse-lite`, `spdx-exceptions`). | Legal review required before production. |
| PC-10 | 11 | Android provenance | High | PARTIAL | Release APK/AAB rebuilt from current source; v2 signature verified. Debug APK reused; no physical device/cellular. | Android release artifact provenance closed locally; device validation remains blocked. |
| PC-11 | 11 | Signing trust | High | BLOCKED | Local artifacts are signed with the project-local Ed25519 key (`SHA256SUMS.sig` verified); no public key owner/rotation/revocation or repository signing secret. | No independent publisher trust claim. |
| PC-12 | 13 | Hosted CI | High | PASS | GitHub Actions run `46527195985` at `4b9aaacf19`; 9/9 jobs passed, including six OS/arch test jobs and Android companion. Hosted release run `46520462724` built all six targets and passed verify. | Hosted CI gate closed; signing secret remains external. |
| PC-13 | 13 | Human voice corpus | High | BLOCKED | No natural English/French/Algerian-Arabic/code-switch scored corpus. | No multilingual voice production claim. |
| PC-14 | 7 | Real vendor | High | BLOCKED | No production agent endpoint/credentials. | External-agent support remains preview. |
| PC-15 | 4 | Real-repo perf/context | Medium | PARTIAL | Synthetic 1k/10k/50k only; no current real-repo p50/p95 or model-outcome retrieval test. | No broad scale claim. |
| PC-16 | 2/3 | Agent-internal effects | Medium | OPEN | Host verifies/journal its effects; tool actions inside vendor agents are not intercepted. | Tool-capable agents remain restricted by approval only. |
| PC-17 | 8 | Optimization | Low | DEFERRED | No measured budget violation; no optimization applied. | No speed claim. |

## New local change in this closure pass

`security/network-pinned.ts` and `network-policy.ts` now validate DNS results and
open the socket to the validated address using Node HTTP(S) `lookup`, preserving
Host/SNI. Controlled integration test: `authorization.test.ts`.

## Decision rule

No PC-01/02/03/06/09/11/13/14 item is silently waived; PC-10 and PC-12 are closed. The supported scope
is **local trusted-development workflows with explicit human approvals**; OS
sandbox and independent/external evidence remain required for broader production
support.

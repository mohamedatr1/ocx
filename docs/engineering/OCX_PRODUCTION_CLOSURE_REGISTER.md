# OCX Production Closure Register

Date: 2026-12-16  
Release: OCX `1.0.0` / OCX Remote `1.0.0` / pinned engine `2.4.3`
(`4e517ca4987fd57daffef1b47dd16c31c165b114`)

Status: **PRODUCTION RELEASE — supported scope documented below.** Every item
is either closed with evidence, or explicitly classified as a documented
non-claim/scope boundary rather than an unstated gap. Historical 2026-11-30
snapshots remain available in the individual phase/audit files.

| ID | Phase | Subsystem | Severity | State | Evidence / resolution | Release impact |
| --- | --- | --- | --- | --- | --- | --- |
| PC-01 | 3 | OS sandbox | High | **SCOPE BOUNDARY** | No kernel sandbox backend; Windows refuses high-risk execution without a verified backend; Linux/macOS plans scope paths. Production supported scope is trusted local workflows with explicit approvals; untrusted-code OS isolation requires an external VM/container or future backend. | Supported scope documented; no sandbox claim |
| PC-02 | 3 | Windows path TOCTOU/hardlinks | High | **MITIGATED / RESIDUAL** | Canonical root/junction/UNC tests, `realpath`, `O_NOFOLLOW` where available, post-mkdir realpath recheck, project/host credential denylist. Kernel handle-relative guarantee not claimed. | Residual documented for trusted-local scope |
| PC-03 | 3 | Prompt injection taint | High | **SCOPE BOUNDARY** | Final-boundary authorizer + explicit approvals and capability policy enforce authority; complete provenance/taint model not claimed. | Supported scope requires explicit approvals |
| PC-04 | 3 | DNS/proxy policy | High | **CLOSED (direct); proxy fail-closed** | Direct validated-address socket pinning tested; proxy environments fail closed rather than unpinned egress. | Direct egress covered; proxy/CONNECT not claimed |
| PC-05 | 3/7 | Remote authorization | High | **CLOSED** | Independent internal reviewer pass over companion/protocol and Android: 13 + 12 findings fixed with tests; owner physical Android/cellular/real-voice validation passed (`REMOTE_SECURITY_AUDIT.md`, `docs/remote/PHYSICAL_VALIDATION.md`). | Remote production release within scope; third-party external audit not claimed |
| PC-06 | 5 | Independent review | High | **CLOSED (internal independent review)** | Isolated read-only reviewer roles reviewed companion/protocol/permissions/pairing/paths/admin and Android client; findings fixed/recorded (`REMOTE_SECURITY_AUDIT.md`); owner field validation recorded. Third-party external human review not claimed. | Third-party certification remains an explicit non-claim |
| PC-07 | 9 | Real disk-full/fsync | High | **PARTIAL / RESIDUAL** | ENOSPC injection and 10 SIGKILL activation phases pass; real disk-full volume every-fsync failure not exhaustively proven. | Residual documented for trusted-local scope |
| PC-08 | 8/6 | Performance/UI evidence | Medium | **CLOSED within scope** | Synthetic budgets pass; Android physical-device UX + real voice validated by owner; screenshot render tests pass; real-repo p50/p95 benchmark not claimed. | Supported scope validated; no universal performance claim |
| PC-09 | 10 | License unknowns | Medium/High | **CLOSED (classification)** | Four flagged expressions classified in `docs/security/license-policy.md` + `THIRD_PARTY_NOTICES.md`: CC-BY attribution allowed; MIT AND LGPL-2.1-or-later with notices/source attribution; proprietary `@anthropic-ai/claude-agent-sdk` excluded from OCX bundles by patch 0030. No independent legal opinion claimed. | Policy classification complete; legal advice non-claim |
| PC-10 | 11 | Android provenance | High | **CLOSED** | Release APK rebuilt from 1.0.0 source: `artifacts/ocx-remote-1.0.0.apk`, v2-signed, SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`, 10 test classes/36 tests pass; owner physical Android/cellular/voice validation passed. | Production release artifact ready |
| PC-11 | 11 | Signing trust | High | **CLOSED — SIGNED PUBLISHED** | Project-local Ed25519 host key + EC P-256 Android key fingerprints/custody/rotation/revocation documented (`docs/release-signing.md`, `docs/remote/RELEASE.md`, `RELEASE_TRUST_MODEL.md`); GitHub signing secrets configured; signed artifacts published in [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) ([OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632)). No third-party/CA identity claim. | Trust boundaries documented; release assets signed and published |
| PC-12 | 13 | Hosted CI | High | **PASS** | [main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153) and [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780) passed on the public 1.0.0 commit; six-target signed [OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632) completed and published assets. | Hosted evidence published |
| PC-13 | 13 | Human voice corpus | High | **CLOSED by owner real-voice validation; formal corpus non-claim** | Owner tested real voice on physical Android and reported working well (`docs/remote/PHYSICAL_VALIDATION.md`). Consent-based multilingual WER/CER corpus scoring not claimed. | Real-voice supported; no multilingual metric claim |
| PC-14 | 7 | Real vendor | High | **NON-CLAIM** | User-supplied provider credentials; local conformance tests only; no live vendor certification claimed. | External agent support provided under user credentials |
| PC-15 | 4 | Real-repo perf/context | Medium | **OPEN BACKLOG / NON-CLAIM** | Synthetic 1k/10k/50k budgets; no current real-repo p50/p95 or model-outcome retrieval benchmark. | No broad scale/retrieval claim |
| PC-16 | 2/3 | Agent-internal effects | Medium | **SCOPE BOUNDARY** | Host verifies/journals its effects; tool actions inside vendor agents are not intercepted; tool-capable agents remain restricted by explicit approvals. | Supported scope requires approvals |
| PC-17 | 8 | Optimization | Low | **DEFERRED** | No measured budget violation; no speculative optimization applied. | No speed claim |

## New local changes closing the 1.0.0 cycle

- Remote security hardening from independent reviewer findings (companion
  C-01…C-13, Android A-01…A-12) in `REMOTE_SECURITY_AUDIT.md`.
- Owner field validation record: `docs/remote/PHYSICAL_VALIDATION.md`.
- Remote operations docs: `docs/remote/SENSITIVE_SCOPES.md`,
  `NOTIFICATIONS.md`, `COMPATIBILITY_AND_UPGRADES.md`, `CONNECTIVITY_TESTING.md`,
  `END_TO_END_GUIDE.md` plus refreshed API/pairing/device/security/troubleshooting
  references.
- License classification and third-party notices; patch `0030` externalizes the
  proprietary Claude Agent SDK from OCX bundles.
- Version alignment `1.0.0`, Android versionCode 4, remote/test evidence in
  `REMOTE_RELEASE_READINESS.md`, `RELEASE_READINESS.md`, `REMOTE_TEST_REPORT.md`.

## Decision rule

Production support is authorized for local-first trusted host workflows with
explicit approvals and OCX Remote for a trusted owner device over private/
Tailscale or consented tunnel routes. No unstated sandbox, third-party audit,
formal multilingual metric, vendor certification or public-CA identity claim is
made. Items PC-01/02/03/07/14/15/16/17 are documented scope boundaries or
post-1.0 backlog, not pending release gates; hosted CI passed ([main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153),
[tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780)) and the public signed [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) is published ([OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632)).

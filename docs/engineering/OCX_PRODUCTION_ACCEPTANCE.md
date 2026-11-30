# OCX Production Acceptance

Date: 2026-11-30  
Verdict: **NOT PRODUCTION READY — INTERNAL VALIDATION ONLY**

## Required gates

| Gate | Status | Evidence |
| --- | --- | --- |
| Full local acceptance | PASS | 267 tests, clean source `c58279075c`; current DNS change needs final rerun |
| Six-target build/provenance | PARTIAL | artifact `3a8f62c081`; current worktree includes post-artifact DNS-pinning code |
| Host runtime isolation | PASS (local) | separate engine roots, `service-ocx.json`, distinct port smoke |
| OS sandbox against untrusted code | **FAIL/BLOCKED** | no verified backend on this Windows host; no fallback claim |
| Race-free Windows filesystem boundary | **PARTIAL** | canonical checks/tests; handle-based TOCTOU/hardlink origin open |
| DNS-to-socket policy | PASS (local, direct egress) | pinned validated address test; proxy behavior unreviewed |
| Prompt-injection final boundary | PARTIAL | authorizer/fixtures; no complete taint graph |
| Independent security review | **BLOCKED** | no independent reviewer |
| Hosted CI | **BLOCKED** | no credentials/logs |
| Android artifacts | PASS (local) | release APK/AAB rebuilt; v2 signature verified |
| Physical Android/cellular | **BLOCKED** | no device/SIM execution |
| Human voice corpus | **BLOCKED** | no corpus/reviewers |
| License review | **BLOCKED** | four bundled unknowns |
| Public signing trust | **BLOCKED** | local unsigned build; no key owner/revocation |
| Real vendor agent | **BLOCKED** | no endpoint/credentials |

## Supported scope statement

Only **local, trusted-development workflows with explicit human approvals** are
covered by the local evidence. Unrestricted/untrusted project execution,
production remote access, multilingual voice claims, Android support, public
signed distribution and external-agent production support are **not** accepted.

## Promotion requirements

Close PC-01 (sandbox), PC-02 (Windows TOCTOU), PC-03 (taint/provenance), PC-06
(independent review), PC-09 (licenses), PC-10/11 (Android/signing), PC-12/13/14
(CI/human/vendor), then rerun full acceptance and rebuild/verify all six
artifacts from the exact source. No promotion is permitted by this document.

# OCX Production Acceptance

Date: 2026-11-30  
Verdict: **NOT PRODUCTION READY — INTERNAL VALIDATION ONLY**

## Required gates

| Gate | Status | Evidence |
| --- | --- | --- |
| Full local acceptance | PASS | 270 tests, clean source `251b3d9a40` |
| Six-target build/provenance | PASS | local artifact `251b3d9a40`; hosted release built all six targets and verified source (`46520462724`) |
| Host runtime isolation | PASS (local) | separate engine roots, `service-ocx.json`, distinct port smoke |
| OS sandbox against untrusted code | **FAIL/BLOCKED** | no verified backend on this Windows host; no fallback claim |
| Race-free Windows filesystem boundary | **PARTIAL** | canonical checks/tests; handle-based TOCTOU/hardlink origin open |
| DNS-to-socket policy | PASS (direct); proxy fail-closed | pinned validated address test; proxy environments are rejected, not bypassed |
| Prompt-injection final boundary | PARTIAL | authorizer/fixtures; no complete taint graph |
| Independent security review | **BLOCKED** | no independent reviewer |
| Hosted CI | **PASS** | GitHub Actions run `46527195985`: 9/9 jobs at `4b9aaacf19` |
| Android artifacts | PASS (local) | release APK/AAB rebuilt; v2 signature verified; Android unit tests pass in hosted CI |
| Physical Android/cellular | **BLOCKED** | no device/SIM execution |
| Human voice corpus | **BLOCKED** | no corpus/reviewers |
| License review | **BLOCKED** | four bundled unknowns |
| Public signing trust | **BLOCKED** | local project-key signature verified; no public key owner/revocation |
| Real vendor agent | **BLOCKED** | no endpoint/credentials |

## Supported scope statement

Only **local, trusted-development workflows with explicit human approvals** are
covered by the local evidence. Unrestricted/untrusted project execution,
production remote access, multilingual voice claims, Android support, public
signed distribution and external-agent production support are **not** accepted.

## Promotion requirements

Close PC-01 (sandbox), PC-02 (Windows TOCTOU), PC-03 (taint/provenance), PC-06
(independent review), PC-09 (licenses), PC-11 (signing ownership), PC-13 (human
corpus) and PC-14 (vendor), then rerun full acceptance and rebuild/verify all
six artifacts from the exact source. PC-10 Android release provenance and PC-12
hosted CI are closed; physical Android/cellular remains blocked. No promotion is
permitted by this document.

# OCX Final Production Report

Date: 2026-11-30  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`  
Current source: post-Phase-14 security closure (DNS pinning, sandbox fail-closed, isolation)
Artifact: rebuilt from source `3a8f62c081`; six-target identity verified  
Exact acceptance: `c58279075c1374b95ca621346fae5e74229ec2f3`

## Final verdict

**NOT PRODUCTION READY — INTERNAL VALIDATION ONLY.**

The engine is materially improved, but the evidence does not support a
production release. The remaining blockers are not cosmetic and are not waived.

## What is locally verified

- 267 OCX tests pass / 0 fail, 1,771 assertions at the prior exact source.
- OCX/OpenCode runtime isolation: separate engine data/sessions, config/state,
  `service-ocx.json` and service port.
- Final-boundary authorization, path guards, redaction and remote replay/
  revocation tests.
- DNS-to-socket pinning for direct HTTP(S) egress with controlled-server test.
- Activation locking, concurrent rejection, ENOSPC injection and SIGKILL at 10
  activation phases.
- Verification states and stale-evidence rejection.
- Per-artifact build metafiles, bundled graph and SBOM links.
- Synthetic 1k/10k/50k performance budgets pass.
- Six local artifact identities verified for the current source.

## Not production-ready

| Blocker | Consequence |
| --- | --- |
| No OS sandbox on tested Windows host | Untrusted project execution is not isolated |
| Windows TOCTOU/hardlink-origin gaps | Filesystem authorization not race-free |
| Incomplete prompt-injection taint graph | Untrusted text can influence actions beyond tested policy |
| No independent security/quality review | No external assurance |
| Current source postdates artifact | Artifacts must be rebuilt and accepted |
| Unsigned local artifact | No public trust/signing lifecycle |
| Android physical/cellular validation | Release APK/AAB rebuilt and v2-verified; device/cellular execution absent |
| Unknown bundled licenses | Legal review open |
| Hosted CI | GitHub Actions run `46527195985`, 9/9 jobs at `4b9aaacf19`; hosted release built all six targets (`46520462724`) |
| No human voice corpus/physical Android | Multilingual/device claims blocked |
| No real production vendor | External agent production support blocked |

## Supported local scope

Local trusted-development workflows with explicit human approvals, Windows x64
host execution, and the documented local tools. No unrestricted untrusted
execution, production remote, Android or multilingual production claim.

## Required next work

See `OCX_PRODUCTION_CLOSURE_REGISTER.md`, `OCX_PHASE_15_PLAN.md`,
`OCX_PRODUCTION_ACCEPTANCE.md`, `OCX_SECURITY_ACCEPTANCE.md`, and
`OCX_EXTERNAL_BLOCKERS.md`.

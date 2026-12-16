# OCX External Validation Blockers

Date: 2026-12-16  
Release: OCX `1.0.0` / OCX Remote `1.0.0` / engine `2.4.3`
(`4e517ca4987fd57daffef1b47dd16c31c165b114`)

## Status

**Release blockers are closed for the documented supported scope.** The table
distinguishes owner-closed evidence, internal-review evidence, and items that
remain explicit non-claims/scope boundaries rather than hidden blockers.

| Item | Resolution for 1.0.0 | Status |
| --- | --- | --- |
| Hosted CI on a public commit | Local gates pass on this tree; GitHub Actions workflows (`ocx-ci.yml` six-OS matrix, `ocx-release.yml` six-target signed assembly) are configured. Owner makes the repository public and pushes the 1.0.0 tree; hosted run is produced by that push/tag. | **Owner action on publish** (not a local engineering blocker) |
| Physical Android device + cellular SIM | Owner validated real Android install/use, cross-network cellular connectivity and real voice input on 2026-12-16 (`docs/remote/PHYSICAL_VALIDATION.md`). | **Closed — owner field validation** |
| Human multilingual voice corpus | Owner real-voice validation passed. Formal consent-based English/French/Algerian-Arabic/code-switch WER/CER scoring is an explicit non-claim, not required for 1.0.0's stated support. | **Boundary — no multilingual metric claim** |
| Independent security/accessibility review | Independent internal isolated-reviewer security pass over companion/protocol and Android completed; all findings fixed with regression tests (`REMOTE_SECURITY_AUDIT.md`). Third-party external audit is not claimed. | **Closed internally; no third-party audit claim** |
| Independent license review | Four flagged expressions classified in `docs/security/license-policy.md` with notices in `THIRD_PARTY_NOTICES.md`; proprietary Anthropic SDK excluded from OCX bundles by patch 0030. No independent legal opinion is claimed. | **Closed as documented policy classification** |
| Public signing-key owner/revocation | Project release owner custody/rotation/revocation procedure documented (`docs/release-signing.md`, `docs/remote/RELEASE.md`); owner configures GitHub signing secrets. No public-CA/third-party identity claim. | **Documented; owner publishes signed assets** |
| Real external production agent endpoint | Users configure their own provider credentials; local contract/conformance is tested. Live third-party vendor certification is not claimed. | **Explicit non-claim; user-supplied providers** |
| Windows/macOS/Linux native matrix | Hosted CI previously passed 9/9 jobs on the rc tree; six-target workflow builds all platforms. Windows x64 1.0.0 host binary verified locally; other targets run in the public six-OS CI matrix. | **Ready; hosted run on publish** |
| OS sandbox / untrusted child-process isolation | Not implemented/claimed; production supported scope is trusted local workflows with explicit approvals; untrusted-code isolation requires an external VM/container or future backend. | **Explicit scope boundary / non-claim** |

## Release consequence

OCX `1.0.0` and OCX Remote `1.0.0` are **production releases within the
documented supported scope**. No claim is made for third-party external audit,
OS-level sandboxing of arbitrary untrusted child processes, formal multilingual
WER/CER accuracy, live vendor certification, remote terminal/writes, or public
CA code signing. Hosted CI results for the public 1.0.0 commit are generated
when the owner publishes the repository.

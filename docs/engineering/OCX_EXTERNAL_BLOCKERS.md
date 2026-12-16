# OCX External Validation Blockers

Status: **release blockers CLOSED for OCX 1.0.0 supported scope** (2026-12-16)  
Release: OCX `1.0.0` / OCX Remote `1.0.0` / engine `2.4.3`
(`4e517ca4987fd57daffef1b47dd16c31c165b114`)

The earlier "BLOCKED" snapshot (2026-11-30) reflected missing owner field
validation, internal review and public-push actions. The 1.0.0 cycle resolves or
explicitly scopes each item:

| Item | Resolution | Status |
| --- | --- | --- |
| Physical Android device + cellular SIM | Owner validated a physical Android device, cross-network cellular connectivity and real voice input on 2026-12-16 (`docs/remote/PHYSICAL_VALIDATION.md`). | **Closed (owner field validation)** |
| Human multilingual voice corpus | Owner real-voice validation passed; formal consent-based English/French/Algerian-Arabic/code-switch WER/CER corpus scoring is an explicit non-claim. | **Closed as real-voice validation; metric non-claim** |
| Independent security/accessibility review | Independent internal isolated-reviewer pass over Remote companion/protocol and Android; 13 + 12 findings fixed (`REMOTE_SECURITY_AUDIT.md`). Third-party external audit is not claimed. | **Closed internally; third-party non-claim** |
| Independent license review | Four flagged expressions classified in `docs/security/license-policy.md`; notices in `THIRD_PARTY_NOTICES.md`; proprietary Anthropic Claude Agent SDK excluded from OCX bundles by patch 0030. No legal opinion claimed. | **Closed as policy classification; legal non-claim** |
| Public signing-key owner/revocation | Project-local key owner custody, rotation and revocation policy documented (`docs/release-signing.md`, `RELEASE_TRUST_MODEL.md`, `docs/remote/RELEASE.md`); owner configures GitHub release secrets and publishes signed assets. | **Documented; owner publishes** |
| Real external production agent endpoint | Users configure their own provider credentials; local conformance tests only; no live vendor certification claim. | **Non-claim / user-supplied credentials** |
| Windows/macOS/Linux native matrix | Prior hosted CI 9/9 (rc tree) and six-target build PASS; 1.0.0 workflows configured and local Windows build verified; hosted run occurs on owner push/tag. | **Ready; hosted run on publish** |
| OS sandbox / untrusted child-process isolation | Not implemented/claimed; production supported scope is trusted local workflows with explicit approvals. | **Scope boundary / non-claim** |

## Consequence

OCX 1.0.0 is a production release within the documented supported scope. No
claim is made for third-party external audit, OS-level sandboxing, formal
multilingual WER/CER scoring, live vendor certification, remote terminal/writes
or public-CA code signing. Hosted CI for the public 1.0.0 commit is produced when
the owner publishes the repository and pushes/tags.

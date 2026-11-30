# OCX External Validation Blockers

Date: 2026-11-30  
Release candidate: `1.0.0-rc.1`  
Local source: pending final rebuild verification.

The following required evidence cannot be produced from this workstation. They
are **EXTERNALLY BLOCKED**, not passed and not replaced by mocks.

| Blocker | Why required | Current evidence | Status |
| --- | --- | --- | --- |
| Hosted CI on exact commit | Independent reproducibility and retained logs | Local acceptance and release identity only | BLOCKED |
| Physical Android device + cellular SIM | Pairing, Keystore, network handoff, lifecycle | Android tests skipped; APK/AAB reused | BLOCKED |
| Human multilingual voice corpus | English/French/Algerian Arabic/code-switch WER/CER and human scoring | Synthetic/local fixtures only | BLOCKED |
| Independent security/accessibility review | Adversarial sign-off, screen reader/contrast | Internal checks and review aids only | BLOCKED |
| Public signing-key owner/revocation | Publisher identity and key rotation | Project-local Ed25519/Android keys | BLOCKED |
| Real external production agent endpoint | Vendor auth/quota/lifecycle proof | Local HTTP/SSE conformance only | BLOCKED |
| Windows/macOS/Linux physical matrix | Native execution of all six artifacts | Windows x64 locally exercised; cross-builds unexecuted | PARTIAL |

No installation or download was performed for this phase; the workstation's
limited C: space was not used. If future tools are needed, install them on `D:`.

## Release consequence

The project may be described as **INTERNAL VALIDATION READY**, not production
release ready. Hosted CI is green (run `46516672037`); physical Android, human voice, independent review and
real vendor claim is made.

## Phase 13 probe result

`bun scripts/external-validation.ts` (machine-readable output:
`reports/external-validation.json`) reports **blocked**:

- hosted CI token and GitHub CLI absent;
- no `adb`/physical Android device;
- no `OCX_HUMAN_CORPUS`;
- no independent security/accessibility review artifacts;
- no public key owner/revocation policy;
- no external agent endpoint/credentials.

Only the public origin is present. `--require` exits nonzero while blocked. This
is an input gate, not evidence that human judgment, hardware, or independence
was supplied.

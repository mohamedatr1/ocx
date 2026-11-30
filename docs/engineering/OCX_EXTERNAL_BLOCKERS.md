# OCX External Validation Blockers

Date: 2026-11-30  
Release candidate: `1.0.0-rc.1`  
Local source: artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS.

The following required evidence cannot be produced from this workstation. They
are **EXTERNALLY BLOCKED**, not passed and not replaced by mocks.

| Blocker | Why required | Current evidence | Status |
| --- | --- | --- | --- |
| Hosted CI on exact commit | Independent reproducibility and retained logs | GitHub Actions run `46527195985`, 9/9 jobs at `4b9aaacf19`; hosted six-target build `46520462724` | PASS |
| Physical Android device + cellular SIM | Pairing, Keystore, network handoff, lifecycle | Android unit tests PASS; release APK/AAB rebuilt and v2-verified; no device/SIM | BLOCKED |
| Human multilingual voice corpus | English/French/Algerian Arabic/code-switch WER/CER and human scoring | Synthetic/local fixtures only | BLOCKED |
| Independent security/accessibility review | Adversarial sign-off, screen reader/contrast | Internal checks and review aids only | BLOCKED |
| Independent license review | Legal clearance of bundled components | Four unknown/review licenses documented | BLOCKED |
| Public signing-key owner/revocation | Publisher identity and key rotation | Project-local Ed25519/Android keys | BLOCKED |
| Real external production agent endpoint | Vendor auth/quota/lifecycle proof | Local HTTP/SSE conformance only | BLOCKED |
| Windows/macOS/Linux native matrix | Native execution of all six targets | Hosted CI tests on all six OS/arch runners; release builds PASS | PASS |

The existing Android SDK/JDK/Gradle toolchain was used and the emulator AVD was
placed on `D:`; no external tool installation was needed. Physical hardware,
humans and independent review cannot be installed on this workstation.

## Release consequence

The project may be described as **INTERNAL VALIDATION READY**, not production
release ready. Hosted CI and native six-target tests are green; physical Android,
human voice, independent review and a real vendor claim are not made.

## Phase 13 probe result

`bun scripts/external-validation.ts` (machine-readable output:
`reports/external-validation.json`) reports **blocked**:

- no physical Android device/cellular SIM;
- no `OCX_HUMAN_CORPUS`;
- no independent security/accessibility/license review artifacts;
- no public key owner/revocation policy;
- no external agent endpoint/credentials.

Hosted CI and the public origin are present; hardware, humans and independent review are not. `--require` exits nonzero while blocked. This
is an input gate, not evidence that human judgment, hardware, or independence
was supplied.

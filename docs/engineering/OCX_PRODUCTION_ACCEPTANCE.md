# OCX Production Acceptance

Date: 2026-12-16  
Verdict: **PRODUCTION RELEASE — supported scope (OCX 1.0.0 / OCX Remote 1.0.0 /
engine 2.4.3)**

## Acceptance table

| Gate | Status | Evidence |
| --- | --- | --- |
| Local repository/identity gates | PASS | `verify:identity`; overlay/separation/patch checks; 31 patches apply (includes SDK license exclusion) |
| OCX core suite | PASS | `278 pass / 0 fail, 1,839 assertions across 69 files` |
| Remote contract/auth/hardening tests | PASS | 25 pass / 0 fail (129 assertions), including restart replay guard, pairing disable, poll-token consumption, host-path denylist |
| Android unit tests + build | PASS | 10 classes / 36 tests pass; `assembleRelease` BUILD SUCCESSFUL |
| Android release APK provenance | PASS | `artifacts/ocx-remote-1.0.0.apk`; v2 signature verified; signer cert SHA-256 `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`; SHA-256 `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400` |
| Windows x64 host binary | PASS | `artifacts/ocx-windows-x64/bin/ocx.exe` OCX `1.0.0`, SHA-256 `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`; `ocx remote doctor` verified after deploy |
| Physical Android device | PASS (owner validation 2026-12-16) | real device use, approvals/notifications, real voice; `docs/remote/PHYSICAL_VALIDATION.md` |
| Cellular cross-network connectivity | PASS (owner validation 2026-12-16) | real Android on mobile data across networks; see above |
| Real voice input | PASS (owner validation 2026-12-16) | real speech dictation reported working well; formal multilingual WER/CER corpus is a non-claim |
| Independent security review | PASS (internal independent reviewer pass) | companion + Android findings fixed (`REMOTE_SECURITY_AUDIT.md`); not a third-party external audit |
| Host runtime isolation | PASS | separate OCX engine data/sessions/config/state/`service-ocx.json`/service port; smoke tests |
| OS sandbox for untrusted code | SCOPE BOUNDARY | no verified Windows/Linux/macOS sandbox; high-risk execution fails closed; trusted-local workflow scope only |
| Path TOCTOU/hardlinks | RESIDUAL DOCUMENTED | canonical/realpath, O_NOFOLLOW where supported, post-mkdir checks; handle-relative guarantee not claimed |
| DNS/proxy policy | PASS direct; proxy fail-closed | validated-address socket pinning tested; proxy env rejected |
| Prompt-injection authority | SCOPE BOUNDARY | final-boundary authorizer + explicit approvals/capability policy; complete taint model not claimed |
| Notification delivery guarantees | PASS (documented) | `docs/remote/NOTIFICATIONS.md`; process death local-only guarantees; two-step Always; exact-host actions; generic text |
| Sensitive scopes assessment | PASS | `docs/remote/SENSITIVE_SCOPES.md`; opt-in defaults, consent, warnings, protected credential-state paths |
| Compatibility/upgrade/de-registration | PASS (documented) | `docs/remote/COMPATIBILITY_AND_UPGRADES.md` |
| Poor-network recovery | PASS (documented) | `docs/remote/CONNECTIVITY_TESTING.md` |
| License classification | PASS (policy classification) | `docs/security/license-policy.md`, `THIRD_PARTY_NOTICES.md`; proprietary SDK excluded from bundles; no legal opinion claim |
| Hosted CI on exact public commit | PASS | [main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153) and [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780) success; signed [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) published via [OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632) |

## Supported scope statement

Production support covers local-first trusted host workflows with explicit human
approvals, the pinned engine `2.4.3` compatibility line, and OCX Remote for a
trusted owner Android device over private/Tailscale or consented tunnel routes.
It does not claim OS sandboxing for arbitrary untrusted child processes,
third-party external audit, formal multilingual WER/CER scoring, live vendor
certification, public CA code signing, remote terminal/file writes/Git
mutations/FCM push, cloud continuation for a powered-off host, or auto prompt
resend.

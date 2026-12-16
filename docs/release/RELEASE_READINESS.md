# OCX Release Readiness

- Date: 2026-12-16
- Release: OCX `1.0.0` / OCX Remote `1.0.0` / engine `2.4.3`
  (`4e517ca4987fd57daffef1b47dd16c31c165b114`)
- Android: `dev.ocx.remote` `1.0.0` (versionCode 4)
- Release APK SHA-256:
  `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`
- Host Windows x64 binary SHA-256: `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`
- Final status: **PRODUCTION RELEASE — supported scope documented in root
  [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md)**

Canonical documents: root [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md),
[`OCX_FINAL_REVIEW.md`](../engineering/OCX_FINAL_REVIEW.md),
[`OCX_FINAL_PRODUCTION_REPORT.md`](../engineering/OCX_FINAL_PRODUCTION_REPORT.md),
[`REMOTE_RELEASE_READINESS.md`](../../REMOTE_RELEASE_READINESS.md),
[`REMOTE_SECURITY_AUDIT.md`](../../REMOTE_SECURITY_AUDIT.md) and
[`docs/remote/END_TO_END_GUIDE.md`](../remote/END_TO_END_GUIDE.md).

## Verified for 1.0.0

- Version identity check passes (OCX 1.0.0, engine 2.4.3, Android 4/1.0.0,
  protocol 1); 31 patches apply (including patch 0030 externalizing the
  proprietary Claude Agent SDK).
- OCX core suite: `278 pass / 0 fail, 1,839 assertions across 69 files`; remote auth/contract 25 pass / 0 fail; Android
  unit tests 10 classes / 36 tests pass; screenshots render.
- Android release APK `artifacts/ocx-remote-1.0.0.apk` v2-verified with project
  release signer; Windows host binary built from this tree and companion
  `ocx remote doctor` verified.
- Owner field validation: physical Android device, cross-network cellular,
  real voice (`docs/remote/PHYSICAL_VALIDATION.md`).
- Independent internal security review pass over Remote companion/protocol and
  Android; findings fixed (`REMOTE_SECURITY_AUDIT.md`).
- Notification guarantees, sensitive-scope risk assessment,
  compatibility/upgrade/de-registration and poor-network recovery documentation
  complete (`docs/remote/`).

## Boundaries / publication status

Production scope is trusted local host workflows with explicit approvals and
OCX Remote for a trusted owner phone over private/Tailscale or consented tunnel
routes. Not claimed: OS sandbox for arbitrary untrusted code, third-party
external audit, formal multilingual WER/CER corpus, live vendor certification,
public CA signing identity, remote terminal/file writes/Git mutations/FCM push,
cloud continuation for a powered-off host, auto prompt resend. Project-local
signing custody/rotation is documented; GitHub signing secrets are configured,
hosted CI passed ([main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153), [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780)), and the six-target signed
[GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) is published ([OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632)).

# OCX Release Readiness

- Date: 2026-12-16
- Release: `1.0.0` / engine `2.4.3` (`4e517ca4987fd57daffef1b47dd16c31c165b114`)
- Android: `dev.ocx.remote` `1.0.0` (versionCode 4)
- Verdict: **PRODUCTION RELEASE — supported scope documented below**

Canonical documents: root [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md),
[`OCX_FINAL_REVIEW.md`](OCX_FINAL_REVIEW.md),
[`OCX_FINAL_PRODUCTION_REPORT.md`](OCX_FINAL_PRODUCTION_REPORT.md),
[`OCX_PRODUCTION_CLOSURE_REGISTER.md`](OCX_PRODUCTION_CLOSURE_REGISTER.md),
[`REMOTE_RELEASE_READINESS.md`](../../REMOTE_RELEASE_READINESS.md) and
[`reports/FINAL_REPORT.md`](../../reports/FINAL_REPORT.md).

## Verified

- Version identity (`version.json`, `upstream.lock`, OCX package, Android
  versionCode/versionName, protocol 1).
- Remote auth/contract tests 25/25; Android 10 test classes / 36 unit tests
  pass; screenshots render.
- Android release APK `artifacts/ocx-remote-1.0.0.apk`, v2-signed, SHA-256
  `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`, signer
  cert SHA-256 `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`.
- Windows x64 host binary `artifacts/ocx-windows-x64/bin/ocx.exe` OCX `1.0.0`;
  SHA-256 `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`; companion deployed and `ocx remote doctor` verified.
- OCX core suite: `278 pass / 0 fail, 1,839 assertions across 69 files`.
- Repository isolation/patches/identity checks; 31 patches apply (patch 0030
  externalizes the proprietary Claude Agent SDK).
- Owner field validation: physical Android device + cross-network cellular +
  real voice (`docs/remote/PHYSICAL_VALIDATION.md`).
- Security: independent internal reviewer pass over Remote companion/protocol
  and Android; findings fixed (`REMOTE_SECURITY_AUDIT.md`).
- Remote operational docs complete: notification guarantees, sensitive scopes,
  compatibility/upgrades/de-registration, connectivity testing/recovery and
  updated architecture/security/API/pairing/device/troubleshooting.

## Supported scope / boundaries

Production scope: local-first trusted host workflows with explicit approvals;
OCX Remote for a trusted owner Android device over private/Tailscale or
consented OpenTunnel routes. Not claimed: OS sandbox for arbitrary untrusted
child processes, third-party external audit, formal multilingual WER/CER,
live vendor certification, public CA identity, remote terminal/file writes/Git
mutations/FCM push, cloud continuation for a powered-off host, auto prompt
resend. Project-local signing custody/rotation documented; GitHub signing secrets
are configured. Hosted CI passed ([main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153), [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780)) and the signed
[GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) is published ([OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632)).

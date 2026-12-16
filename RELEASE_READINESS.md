# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Release date:** 2026-12-16  
**Pinned upstream:** engine `v2.4.3` (`4e517ca4987fd57daffef1b47dd16c31c165b114`)  
**Android:** `dev.ocx.remote` versionName `1.0.0`, versionCode `4`  
**Remote protocol:** `v1` (pinned engine `2.4.x`)  
**Final status:** **PRODUCTION RELEASE — supported scope documented below**

## Release verdict

OCX 1.0.0 is ready for real work and public GitHub distribution within its
documented supported scope: local-first trusted host workflows with explicit
human approvals, and OCX Remote for pairing a trusted owner Android device over
private/Tailscale or an explicitly consented OpenTunnel route.

All release blockers from the 1.0.0-rc.1 cycle are closed:

- **Physical Android + cellular + real voice validation** — owner tested the
  Android app on a real device, cross-network cellular connectivity and real
  voice input, reporting everything working well (2026-12-16;
  `docs/remote/PHYSICAL_VALIDATION.md`).
- **Independent security review** — isolated-reviewer pass over companion,
  protocol, pairing, file paths, rate limits/admin interface and the Android
  client; every finding fixed with regression tests (`REMOTE_SECURITY_AUDIT.md`).
- **Notification guarantees** — process-death behavior and delivery guarantees
  defined, confirmation steps hardened, generic notification text
  (`docs/remote/NOTIFICATIONS.md`).
- **Rate limits and pairing restart behavior** — re-keyed per code/pairing/
  device, pre-auth/pre-body gating, pairing-disable invalidation, restart
  timestamp guard, one-time terminal poll result (`docs/remote/CONNECTIVITY_TESTING.md`,
  `REMOTE_SECURITY_AUDIT.md`).
- **Sensitive scopes** — risk assessment, consent/warnings, doctor/device
  indicators and protected host credential-state paths
  (`docs/remote/SENSITIVE_SCOPES.md`).
- **Compatibility, upgrades, de-registration** — OCX/engine compatibility gate,
  in-place Android upgrades/rollback, revocation/expiry/pairing-disable
  procedures (`docs/remote/COMPATIBILITY_AND_UPGRADES.md`).
- **Poor-network connectivity and recovery** — test matrix and recovery runbook
  for handoffs, disconnects, tunnel outage, companion restart/rate limits
  (`docs/remote/CONNECTIVITY_TESTING.md`).

## Verified on the 1.0.0 tree

- Version identity gate: `bun run verify:identity` passes (OCX 1.0.0, engine
  2.4.3, Android versionCode 4/versionName 1.0.0, protocol 1).
- Remote unit/contract tests: **25 pass / 0 fail** (`remote-auth.test.ts`,
  `remote-contract.test.ts`, including rate limiter, pairing disabled,
  one-time poll token, restart replay guard, host credential-path denylist).
- Android unit tests: `:app:testDebugUnitTest` — 10 test classes / 36 unit tests pass
  (`ProtocolTest`, `PairingProofTest`, `PairingApiTest`, `ParseToolApprovalTest`,
  `NotificationContractTest`, `ParsingRobustnessTest`, `ChatStopUiTest`,
  `ModelsBusyTest`, `RemoteApiInterruptTest`, `ScreenshotTest`).
- Android release APK: `artifacts/ocx-remote-1.0.0.apk` — APK Signature Scheme
  v2 verified (project EC P-256 release key, same cert SHA-256
  `4f92e20aea6bb9eab7820716e1adebbaad442893e34270d2902396d8b6c86b46`), SHA-256
  `6df0be494f7ab6e9ccd4ae576f8d53b051f81526522779ea5392a65fbdddf400`.
- Host Windows x64 binary rebuilt from this tree:
  `artifacts/ocx-windows-x64/bin/ocx.exe`, version `1.0.0`, SHA-256
  `d38dec3b663a88dabe3126125b9e16ba57a4ff21b0236672a144f5a9cec0c8d7`; local companion deploy verified with `ocx remote doctor`
  (engine service, companion, pairing endpoint, tunnel/Tailscale/bind mode,
  device store `ok`).
- OCX core suite: `278 pass / 0 fail, 1,839 assertions across 69 files` (run on the applied upstream tree).
- Repository gates: `bun run check` PASS (separation, repo hygiene, imports, 31 patches, identity; 641 tracked files at release commit).
- OCX Remote end-to-end guide and updated reference set:
  `docs/remote/END_TO_END_GUIDE.md`, `README.md`, `SECURITY_MODEL.md`,
  `SENSITIVE_SCOPES.md`, `NOTIFICATIONS.md`, `COMPATIBILITY_AND_UPGRADES.md`,
  `CONNECTIVITY_TESTING.md`, `PHYSICAL_VALIDATION.md`, `API_COMPATIBILITY.md`,
  `PAIRING.md`, `DEVICE_MANAGEMENT.md`, `TROUBLESHOOTING.md`,
  `REMOTE_ARCHITECTURE.md`, `ANDROID_BUILD.md`, `RELEASE.md`,
  `PROTOCOL_LIFECYCLE.md`, `NETWORK_SETUP.md`.

Evidence: `REMOTE_SECURITY_AUDIT.md`, `REMOTE_RELEASE_READINESS.md`,
`REMOTE_NETWORK_VALIDATION.md`, `REMOTE_TEST_REPORT.md`,
`docs/remote/PHYSICAL_VALIDATION.md`, `CHANGELOG.md`,
`reports/external-validation.json`.

## Supported scope (production)

- Windows x64 host build is verified locally; all six host targets are built, signed, and published by the GitHub Actions release workflow in [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0).
- Local-first trusted development workflows with explicit human approvals.
- OCX Remote: projects, sessions (including visible subagent/child sessions),
  live chat/tool cards, latest-200 + Load earlier paging, approvals/forms,
  agent/model switching, files/diffs, local notifications with defined
  guarantees, Android voice dictation, private LAN/Tailscale and consented
  OpenTunnel modes.
- Engine API compatibility gate: upstream minor `2.4` (tested `2.4.3`).

## Explicit non-claims / boundaries

These are documented product boundaries and residual risks, not hidden gaps:

- No third-party external security/accessibility/license audit is claimed; an
  independent internal reviewer pass is recorded.
- No OS-level sandbox claim for arbitrary untrusted child processes; the engine
  permission system is a guardrail with explicit approvals.
- No formal human multilingual WER/CER corpus score; owner real-voice validation
  passed.
- No live real-vendor/external-agent contract certification; configure your own
  provider credentials.
- No remote terminal, file content writes/deletes, Git mutations, worktree
  creation, attachments/mentions, FCM push, cloud continuation for a powered-off
  host, automatic prompt resend, or biometric/screenshot protection.
- Release signing uses the project-local key with documented custody/rotation
  in `docs/release-signing.md` and `docs/remote/RELEASE.md`; it is not a public
  CA/identity-attested signature. GitHub signing secrets are configured and the
  signed six-target artifacts are published in [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) ([OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632)).
- Hosted CI passed for the exact public commit: [main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153) and [tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780).

## Public GitHub readiness checklist (completed)

- Repository is public at `github.com/mohamedatr1/ocx`; no keystore, runtime
  token, state file, or private key is tracked.
- GitHub release signing secrets `OCX_RELEASE_SIGNING_KEY` (Ed25519 PEM) and
  `OCX_RELEASE_PUBLIC_KEY` (public PEM) are configured.
- Hosted CI passed for the exact public commit: [OCX CI main run 49918813153](https://github.com/mohamedatr1/ocx/actions/runs/49918813153) and [OCX CI tag run 49918820780](https://github.com/mohamedatr1/ocx/actions/runs/49918820780).
- The six-target signed release passed and published [GitHub Release `ocx-v1.0.0`](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0) via [OCX release run 49918820632](https://github.com/mohamedatr1/ocx/actions/runs/49918820632), including per-target archives, `SHA256SUMS`, `SHA256SUMS.sig`, `update-manifest.json`, `update-assets/`, `release-manifest.json`, `release-signing-key.pub`, and SBOM.
- Android release APK `artifacts/ocx-remote-1.0.0.apk` is v2-signed with the project-local EC P-256 key; SHA-256 and signer fingerprint are in `docs/remote/RELEASE.md`.
- Play distribution remains a separate owner decision (Play App Signing/AAB); sideloaded project-key APKs and Play-signed builds should not be mixed without reinstall/re-pair.

## Rollback / recovery

- Host: install the previous signed host archive, restore `SHA256SUMS` check,
  run `ocx remote doctor`; if the server identity key changed, devices must
  re-pair.
- Android: an older `versionCode` cannot install over a newer one; uninstall
  requires re-pairing (local Keystore keys are deleted), while host device
  records remain until revoked on the host. Back up the release keystore and
  runtime state before upgrades.
- See `docs/remote/COMPATIBILITY_AND_UPGRADES.md` for full procedures.

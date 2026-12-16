# OCX Remote

OCX Remote is a native Android control surface for your OCX instance on your
own computer. The computer remains the execution host; the phone sends
signed commands and renders confirmed state.

Release status: **1.0.0** — production release for the documented supported
scope. Owner validation passed on a physical Android device, cross-network
cellular connectivity and real voice input (2026-12-16); an isolated-reviewer
security pass over companion/protocol and Android was completed and its findings
fixed. See [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md) and
`REMOTE_SECURITY_AUDIT.md` for the evidence boundaries.

## Quick start

On the computer:

```bash
ocx service start
ocx remote start                 # private/loopback, Tailscale or detected LAN
ocx remote pair                  # scan the QR, approve the phone
```

For a different network without a private route:

```bash
ocx remote pair --remote         # explicit consent for the secure tunnel
```

On Android:

1. Install the release APK from `artifacts/ocx-remote-1.0.0.apk`, or build
   `remote/android` (see [ANDROID_BUILD.md](ANDROID_BUILD.md)).
2. Open **OCX Remote → Add your computer → Scan QR**.
3. If the camera cannot scan, tap **Enter address and code**, paste the
   `ocx://pair?...` link printed by the host, and use **Test connection**.
4. Approve the device on the computer.
5. Open a project and continue a real session.

## Documents

- [End-to-end guide](END_TO_END_GUIDE.md) — complete introduction and walkthrough
- [Remote architecture](REMOTE_ARCHITECTURE.md)
- [Security model](SECURITY_MODEL.md)
- [Sensitive scopes assessment](SENSITIVE_SCOPES.md) — `approvals`, `commands`, `filesystem=host`
- [Pairing](PAIRING.md)
- [Network setup](NETWORK_SETUP.md)
- [Connectivity testing and recovery](CONNECTIVITY_TESTING.md) — poor networks, restarts, rate limits
- [Notifications and delivery guarantees](NOTIFICATIONS.md)
- [Compatibility, upgrades, and de-registration](COMPATIBILITY_AND_UPGRADES.md)
- [Device management](DEVICE_MANAGEMENT.md)
- [API compatibility](API_COMPATIBILITY.md)
- [Physical validation record](PHYSICAL_VALIDATION.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Android build](ANDROID_BUILD.md)
- [Release](RELEASE.md)

## Screenshots

Rendered from the real Compose screens with Robolectric:

![Onboarding](screenshots/onboarding.png)
![Home](screenshots/home.png)
![Chat](screenshots/chat.png)
![Empty chat with command palette and prompt templates](screenshots/chat-empty.png)
![Host question card](screenshots/chat-question.png)
![Searchable models](screenshots/session-config.png)
![Searchable agents](screenshots/agent-config.png)

The interface is a Material 3 console with System/Light/Dark themes, tonal
surfaces and restrained status hues. Geist and Geist Mono are bundled for UI
text under the SIL Open Font License 1.1
(`remote/android/third_party/geist-OFL.txt`); IBM Plex Mono is bundled for code
and terminal text under the SIL Open Font License 1.1
(`remote/android/licenses/OFL-IBM-Plex-Mono.txt`).

## Supported functions

Projects and worktrees, sessions (including visible child/subagent sessions and
tool-card links into them), live chat streaming, expandable tool cards,
latest-200 newest-first history with **Load earlier** cursor paging, permission
approvals from the chat card, Home **Needs attention** rows, or notification
actions, host questions/forms, slash-command discovery, agent/model switching,
Android voice dictation into the composer, file browsing and previews,
working-tree and session diffs, local notifications with defined delivery
guarantees, multiple saved computers and device removal. Authenticated devices with the explicit `commands` scope can run the
registered host command palette (`/help`, `/review`, project commands, and other
engine commands) only for devices granted the explicit non-default `commands`
scope. Command templates can perform host shell interpolation upstream; grant
that scope only to trusted devices, or revoke it. The default policy does not
grant `commands` and existing devices must be re-paired after the host policy is
extended.

Host-wide filesystem browsing is **off by default**. Enable it explicitly with
`ocx remote config --set filesystem=host --yes`. Every paired device with the
`files` scope can then read files and create folders anywhere the host user can
on every mounted disk. The `files` scope does **not** permit deletion; a file
`DELETE` path additionally requires the explicit non-default `delete` scope
(`fs.delete`), and no remote deletion route is exposed in this build. Disable
host browsing with `--set filesystem=project`, or revoke the device/files scope.

From the Android app: **Files → Computer** browses all enabled roots; the
folder-plus action creates a directory in the current folder. **Sessions →
New** creates a session in a selected project. Typing `/pair` opens the real
QR/manual pairing flow; the manual screen can test the host connection and
show its name, OCX version, latency and pairing state. In the TUI, `/pair` opens
a fixed-size local browser page with the QR, copy-code/copy-link buttons, a
connection test and an expiry countdown; the CLI prints the terminal QR, the
copyable pairing link and writes `pairing-qr.svg`.

Not exposed: remote terminal, file content writes, Git mutations, worktree
creation, attachments, push notifications and automatic prompt resend after an
ambiguous network result.

## Defaults

- Companion prefers a detected Tailscale address, then a private LAN address,
  then loopback; `--host` overrides, and `ocx remote doctor` lists candidates.
- Tunnel mode targets the companion, never the engine port.
- Pairing codes are single-use, 60-bit and expire in five minutes.
- Devices hold non-exportable ECDSA P-256 keys in Android Keystore.
- Requests are signed and replay-protected; all projects/sessions/files are
  re-resolved server-side.
- Default device scopes are `projects, sessions, chat, files, diff, models`.
  `approvals`, `commands`, and `delete` are opt-in; `terminal` is reserved and
  rejected.
- Host filesystem access is policy-gated (`filesystem=project` by default);
  enabling `filesystem=host` or adding `commands` requires explicit consent.
- Signed requests are limited per device (1200/min) and invalid/unsigned
  requests per address (1200/min); pairing polls allow 300/min per address.
  Limits are in-memory and documented in
  [CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md).
- Pending pairings live in memory and are dropped on companion restart; device
  records and the server identity key persist. See
  [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md).

### Host lifetime and offline reality

The Android app is a signed console over the host; it has no route that shuts
the host down. Closing the app cancels its event stream and leaves the detached
`ocx remote` daemon and the engine service running (covered by the live
integration test). A later app launch reuses the paired device identity.

Execution is host-bound. If the PC is powered off, no agent or tool can run;
the app will show offline and reconnect when the host and tunnel return. OCX
cannot honestly promise cloud continuation for a local engine session.

You can install the OCX binary as a per-user login startup entry that runs
`ocx remote start`; the detached companion then returns after a reboot or
sign-in, and existing pairings survive without needing the QR again. While the
host is off or logged out, execution is impossible.

Host-wide filesystem mode is off by default. Operators may opt in explicitly
with `ocx remote config --set filesystem=host --yes`; treat such devices as
fully trusted. See [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).

## Validation status

Owner validation on a physical Android device, cross-network cellular testing
and real voice input passed on 2026-12-16; see
[PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md). The security review record
and residual risks are in `REMOTE_SECURITY_AUDIT.md` and
[SECURITY_MODEL.md](SECURITY_MODEL.md).

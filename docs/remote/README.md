# OCX Remote

OCX Remote is a native Android control surface for the OCX/OpenCode instance on
your own computer. The computer remains the execution host; the phone sends
signed commands and renders confirmed state.

## Quick start

On the computer:

```bash
ocx service start
ocx remote start                 # private/loopback or detected Tailscale
ocx remote pair                  # scan the QR, approve the phone
```

For a different network without a private route:

```bash
ocx remote pair --remote         # explicit consent for the secure tunnel
```

On Android:

1. Build/install `remote/android` (see [ANDROID_BUILD.md](ANDROID_BUILD.md)).
2. Open **OCX Remote → Add your computer → Scan QR**.
3. Approve the device on the computer.
4. Open a project and continue a real session.

## Documents

- [Remote architecture](REMOTE_ARCHITECTURE.md)
- [Security model](SECURITY_MODEL.md)
- [Pairing](PAIRING.md)
- [Network setup](NETWORK_SETUP.md)
- [Device management](DEVICE_MANAGEMENT.md)
- [API compatibility](API_COMPATIBILITY.md)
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

The interface is a forced-dark Geist/Vercel-style console: black canvas,
white primary actions, graphite borders and restrained status hues. Geist and
Geist Mono are bundled under the SIL Open Font License 1.1
(`remote/android/third_party/geist-OFL.txt`).

## Supported functions

Projects and worktrees, sessions, live chat streaming, tool cards, permission
approvals, host questions/forms, slash-command discovery, agent/model switching,
Android voice dictation into the composer, file browsing and previews,
working-tree and session diffs, local notifications, multiple saved computers
and device removal. Authenticated devices with the explicit `commands` scope can run the
registered host command palette (`/help`, `/review`, project commands, and other
OpenCode commands) only for devices granted the explicit non-default `commands`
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
QR/manual pairing flow. In the TUI, `/pair` opens a fixed-size local browser
page for the QR; the CLI prints the terminal QR and writes `pairing-qr.svg`.

Not exposed: remote terminal, file content writes, Git mutations, worktree
creation, attachments, push notifications and automatic prompt resend after an
ambiguous network result.

## Defaults

- Companion binds loopback unless a private route is explicitly configured.
- Tunnel mode targets the companion, never the OpenCode port.
- Pairing codes are single-use, 60-bit and expire in five minutes.
- Devices hold non-exportable ECDSA P-256 keys in Android Keystore.
- Requests are signed and replay-protected; all projects/sessions/files are
  re-resolved server-side.
- Default device scopes exclude terminal and file modification.
- Host filesystem access is policy-gated (`filesystem=project` by default).

### Host lifetime and offline reality

The Android app is a signed console over the host; it has no route that shuts
the host down. Closing the app cancels its event stream and leaves the detached
`ocx remote` daemon and the OpenCode service running (covered by the live
integration test). A later app launch reuses the paired device identity.

Execution is host-bound. If the PC is powered off, no agent or tool can run;
the app will show offline and reconnect when the host and tunnel return. OCX
cannot honestly promise cloud continuation for a local OpenCode session.

On this Windows host, `~/.local/bin/ocx-remote.exe` is installed as a login
startup entry so the tunnel and detached companion return after a reboot or
sign-in. Pairing survives; the QR code is not needed again. While the machine
is off or logged out, execution is impossible.

Host-wide filesystem mode is enabled on this host. Other operators must opt in
explicitly; the product default remains project-only.

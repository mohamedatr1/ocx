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

The interface is a forced-dark Geist/Vercel-style console: black canvas,
white primary actions, graphite borders and restrained status hues. Geist and
Geist Mono are bundled under the SIL Open Font License 1.1
(`remote/android/third_party/geist-OFL.txt`).

## Supported functions

Projects and worktrees, sessions, live chat streaming, tool cards, permission
approvals, host questions/forms, slash-command palette for registered host
commands, agent/model switching, Android voice dictation into the composer,
file browsing and previews, working-tree and session diffs, local
notifications, multiple saved computers and device removal.

Not exposed: remote terminal, file writes, Git mutations, worktree creation,
attachments, push notifications and automatic prompt resend after an ambiguous
network result.

## Defaults

- Companion binds loopback unless a private route is explicitly configured.
- Tunnel mode targets the companion, never the OpenCode port.
- Pairing codes are single-use, 60-bit and expire in five minutes.
- Devices hold non-exportable ECDSA P-256 keys in Android Keystore.
- Requests are signed and replay-protected; all projects/sessions/files are
  re-resolved server-side.
- Default device scopes exclude terminal and file modification.

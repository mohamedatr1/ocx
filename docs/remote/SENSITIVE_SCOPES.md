# OCX Remote — Sensitive Scopes and Host Exposure Assessment

This document assesses the non-default, high-impact remote capabilities:
`approvals`, `commands`, and host filesystem mode (`filesystem=host`). It
records the implemented controls, remaining risks, and operating rules.

## Scope model in one paragraph

A paired device receives a scope list at approval time. Every request must
carry the device's ECDSA signature, and the companion computes **effective
scopes = device grant ∩ host policy scopes**. After the scope check, each route
must also satisfy the method-aware capability matrix (`capabilities.ts`). The
default grant is `projects, sessions, chat, files, diff, models`; it excludes
`approvals`, `commands`, `delete`, and `terminal`. The default host filesystem
mode is `project`. Sensitive grants are therefore explicit policy decisions,
not defaults.

## 1. `approvals` — remote permission decisions

**Capability:** `approval.decide`. **Routes:** project approvals, session
permission list/reply, form list/reply/cancel, and approval/form SSE events.

**What it grants:** the phone can read pending host tool-permission requests
and answer them: `once`, `always` (requires `confirm: true`), or `reject`; it
can also answer/cancel host question forms.

**Why it is sensitive:** a phone with this scope is the approver for host tool
execution. A stolen or unlocked phone (or a malicious UI/notification source
that could invoke the signed reply path) can authorize dangerous host actions;
combining it with untrusted prompt injection in a running session creates a
self-approval risk if the owner taps without reading the request.

**Implemented controls:**

- Not granted by default; existing device records are not silently upgraded
  when the host policy later adds it — re-pairing gives the device the current
  policy grant.
- Reply decisions are restricted to exactly `once`, `always`, `reject`;
  `always` is rejected unless `confirm === true`.
- Approval events are filtered out of SSE streams for devices without the
  `approvals` scope.
- The UI requires a confirmation step for always-allow (chat card and Home
  Needs attention row) and labels the resource; notification actions require
  an explicit button tap and validate decision strings.
- The host resolves project/session IDs and only forwards replies to the
  engine's permission route.
- Every reply is audit-logged (`remote.permission.replied`) with device ID,
  session ID, request ID and decision.
- Device expiry (default 90 days), server-side immediate revocation, and
  active SSE closure on revoke remain in force.

**Residual risks:** unlocked-device misuse (no biometric gate), social
engineering via a convincing approval request, and notification delivery while
the app process is alive (see [NOTIFICATIONS.md](NOTIFICATIONS.md)).

**Assessment:** acceptable only for a trusted owner device; keep it opt-in,
prefer short device TTLs for high-value hosts, revoke immediately if the phone
is lost, and do not grant it to a shared/borrowed device.

## 2. `commands` — registered host command execution

**Capability:** `command.execute` + `shell.exec`. **Routes:** command discovery
and `POST …/command` (plus requests fail closed with 403 when the scope is
absent; command denials are audit-logged).

**What it grants:** the phone can list registered engine commands for a project
and submit them against a session. Command templates can shell-interpolate
upstream; there is **no per-command approval layer** in this release.

**Why it is sensitive:** the practical effect of a command template is host
shell execution with the host user's privileges, subject only to the engine's
own permission behavior. A compromised device with `commands` is effectively a
remote shell entry point for the templates the host exposes.

**Implemented controls:**

- Excluded from default scopes and from default paired devices.
- Requires both `commands` scope and the `command.execute` + `shell.exec`
  capability pair; `chat` scope is also required by the session command
  handler.
- Enabling `commands` through `ocx remote config --set scopes=…` requires
  `--yes` in non-interactive use or an explicit interactive confirmation, with
  a warning about shell interpolation. Existing devices do not gain it until
  re-paired.
- Pairing approval prints a sensitive-scope warning and includes the granted
  scopes in the approval/audit record; `ocx remote devices` marks devices with
  sensitive scopes; `ocx remote doctor` warns while policy or active devices
  carry sensitive scopes.
- Command names and lengths are validated; attachments and agent mentions are
  rejected; request bodies are capped at 2 MiB; prompt/argument length capped.
- Audit events record accepted/denied commands (`remote.command.accepted`,
  `remote.command.denied`) with device ID, path, and scope/capability reason.

**Residual risks:** upstream command templates may interpolate shell tokens;
the phone is a high-trust operator surface; no per-command prompt exists.

**Assessment:** treat `commands` as full trusted-device authority. Grant only
to a dedicated owner phone, prefer tunnel/Tailscale transport over plain LAN
HTTP, review the host's registered command templates, and revoke on loss.

## 3. Host filesystem mode (`filesystem=host`)

**Capability:** files scope grants `fs.read` + `fs.write`; `fs.delete` remains
reserved under the non-default `delete` scope and no remote deletion route is
exposed. **Policy:** default `filesystem=project`; opt-in `filesystem=host`.

**What it grants:** with host mode enabled, a device with `files` scope can
list host roots, read file previews (2 MiB cap, sensitive-name filter), create
one non-recursive folder per call inside an existing allowed parent, and list
allowed directories. It can also create a session rooted in an arbitrary host
directory when the request includes a `directory` (now explicitly requiring the
`files` scope in addition to `sessions` capability).

**Why it is sensitive:** scope is no longer limited to project roots. The phone
can read anything the host user can read (except sensitive-preview filters) and
create directories across mounted disks. This is a confidentiality and
integrity boundary, not a sandbox. Prompt-driven agent reads/writes can follow
once a session is rooted in a chosen folder, subject to engine permissions.

**Implemented controls:**

- Off by default; enabling requires `ocx remote config --set filesystem=host`
  with interactive confirmation or `--yes` and a printed warning.
- All host paths are absolute, NUL-free, `realpath`-resolved, and checked against
  enumerated roots; file previews are capped at 2 MiB and reject sensitive
  names; folder creation validates a single basename and re-checks the created
  directory with `realpath`.
- Host credential/state files are denied separately from the project-style
  sensitive-name filter: companion/OCX/upstream state and config directories,
  plus `service*.json`, `runtime.json`, `server-key.pem` and `devices.json`
  basenames, are hidden from host listings, previews and folder creation so
  host mode cannot leak the engine password or admin token it protects.
- Project routes remain confined to canonical/worktree roots even when host
  mode is on; relative paths reject `..`, absolute paths, and symlink escapes.
- Custom session directories require both host mode and the device `files`
  scope; the active device scopes are the effective intersection.
- `pairing=off` blocks new redemption/approval and invalidates outstanding
  offers/pending requests on reload; config reload closes active SSE streams so
  narrowed scopes/allowlists apply to already-connected devices, and scoped
  approval events are re-checked at dispatch.
- Pairing approval prints a host-filesystem warning when enabled; `doctor`
  warns while host mode is active; `devices` lists sensitive scopes; file
  read/folder-created events are audit-logged.

**Residual risks:** full host-user read access by design; TOCTOU/reparse races
around path operations are mitigated with realpath + post-check but are not a
kernel handle-based guarantee; folder creation can still affect host directories
chosen by the owner.

**Assessment:** enable only on a host dedicated to the owner, only for a fully
trusted phone, with least-project allowlists when possible; disable
(`filesystem=project`) when host browsing is not needed.

## Verification and operational checklist

Automated coverage includes the capability-matrix tests
(`overlay/packages/cli/test/remote-contract.test.ts`), default-scope tests,
host-sensitive-path tests, pre-start timestamp guard and pairing-disable tests
in `remote-auth.test.ts`. Runtime posture checks:

```bash
ocx remote config                 # inspect scopes and filesystem mode
ocx remote devices                # sensitive scopes are marked in the listing
ocx remote doctor                 # warns for sensitive scopes / host filesystem
ocx remote logs --limit 100       # audit trail, redacted for secrets
```

Operating rules:

1. Keep `approvals`, `commands`, and host filesystem mode off unless needed.
2. Do not grant `approvals` and `commands` on a device that is not solely the
   owner's; both widen the blast radius of a compromised phone.
3. Re-pair after policy changes when a device needs the new scope; narrowing
   policy takes effect immediately through the effective-scope intersection.
4. Use Tailscale/tunnel transport, device expiry, immediate revocation, and
   `ocx remote stop` when remote access is not needed.
5. Never treat host filesystem mode or `commands` as sandboxed; they are
   explicit host-user authority.
6. Cron/operators: `ocx remote doctor` warns whenever sensitive scopes are
   granted or host mode is enabled; review that warning during upgrades.

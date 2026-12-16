# Device management

## Owner commands

```text
ocx remote status
ocx remote start [--host <addr>] [--json]
ocx remote stop [--json]
ocx remote pair [--remote] [--host <addr>] [--yes] [--json]
ocx remote devices [--json]
ocx remote devices rename <device-id> <name> [--json]
ocx remote devices revoke <device-id> [--yes] [--json]
ocx remote devices revoke-all [--yes] [--json]
ocx remote logs [--limit N] [--json]
ocx remote doctor [--json]
ocx remote config [--json]
ocx remote config --set pairing=off|on --set scopes=projects,sessions,chat --set allow-project=<id>
```

`ocx remote devices` shows name, device ID, platform, active/revoked status,
last successful request and a `sensitive:` marker when the device holds
`approvals`, `commands` or `delete`. IDs are stable and appear on Android in
Settings. `ocx remote doctor` warns whenever policy or active devices hold
sensitive scopes, whenever host filesystem mode is enabled, and reports the
active/inactive device split. Sensitive-scope controls and residual risk are
assessed in [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).

Revocation is server-side: the public key is removed from the device registry,
active SSE streams close immediately, and the next signed request returns 401.
Removing the Android app alone does not revoke the device on the host.

If a companion PID is alive but its admin endpoint does not answer, `rename`,
`revoke` and `revoke-all` refuse to edit `devices.json` offline instead of
letting the live process keep authorizing the device and overwrite the disk
change. Retry or stop the companion first; offline device-file edits happen only
when no live companion process owns that state.

## Device record

Stored at `~/.local/state/ocx/remote/devices.json` (0600):

```json
{
  "id": "dev_...",
  "name": "Pixel 9",
  "platform": "Android 16",
  "publicKey": "<SPKI base64>",
  "scopes": ["projects", "sessions", "chat", "files", "diff", "models"],
  "createdAt": "...",
  "lastSeenAt": "...",
  "expiresAt": "...",
  "revokedAt": "..."
}
```

No private key and no bearer token are stored on the host. The default grant
omits `approvals`; add it explicitly with `ocx remote config --set
scopes=projects,sessions,chat,files,diff,approvals,models` (add `commands` only for trusted command execution) only when the phone
is trusted to authorize host tool execution.

## Policy

`config.json` stores:

- `mode`: `private`, `tunnel` or `disabled`.
- `host`, `port`, `pairingTtlSeconds`.
- `tunnel.route`, `tunnel.enabled`, `tunnel.consentAt`.
- `pairingEnabled` (stop issuing new codes without stopping existing devices).
- `policy.scopes`, `policy.allowedProjects`, `policy.deviceTtlDays`,
  `policy.terminal`, `policy.filesystem` (`project` or `host`).

`ocx remote config --set scopes=...commands` requires `--yes` in non-interactive
use (or an interactive confirmation) because command templates can
shell-interpolate; `--set filesystem=host` likewise requires explicit consent.
The human config view prints the active sensitive scopes and warnings. Existing
devices do not gain new scopes automatically — re-pair after broadening policy.

`ocx remote config --set` supports `mode`, `host`, `port`, `pairing-ttl`,
`device-ttl`, `pairing`, `scopes`, `allow-project`, `clear-projects` and
`tunnel`. Enabling the tunnel requires consent or `--yes`. The `terminal`
scope is reserved and rejected because no terminal route is exposed.

The default scope set excludes terminal, file modification and remote command execution. A non-empty
`allowedProjects` list is matched by project ID. Empty means all projects
visible to the local server.

## Emergency disconnect

`ocx remote stop`:

1. asks the loopback-only admin listener to stop;
2. waits for the process to exit; signals SIGTERM/SIGKILL only after the admin
   token proves the PID is this companion (a stale `runtime.json` with a reused
   PID is never killed; if identity cannot be verified it reports `unverified`
   and sends no signal);
3. closes the public and admin listeners and active streams;
4. expires pending pairings;
5. sets mode `disabled` and disables the tunnel;
6. leaves the engine server, projects, sessions and device registry intact.

Starting again (`ocx remote start`) returns to private mode; for tunnel
deployments re-enable the route with `ocx remote config --set tunnel=on --yes`
(or pair with `--remote`). Existing device records can reconnect once the route
is reachable; use `ocx remote devices revoke` when access should not return.

`ocx remote config --set pairing=off` stops new pairing immediately: public
`POST /v1/pair` returns 403 `pairing_disabled`, admin approval is refused,
outstanding offers are cleared and pending requests expire on reload, and pending
lists are hidden. Existing devices stay usable until revoked or stopped.

## Rotation

- Pair again to create a new device key; revoke the old device.
- Rotate the engine server password through the service configuration and
  restart the service/companion if the host credential is suspect.
- The companion's server identity key is generated on first use at
  `server-key.pem`. Replacing it changes the fingerprint and invalidates QR
  assumptions; devices should re-pair.
- Companion restart: device records/revocations/scopes/expiry persist in
  `devices.json`; pending pairing offers and requests are memory-only and are
  cleared (phones polling get `pairing_expired` and should generate a new code).
  Rate-limit counters and nonce caches reset on restart; signed requests whose
  timestamp predates the current companion start instant are rejected
  (`before-start`) to block replay of captured pre-restart requests. See
  [CONNECTIVITY_TESTING.md](CONNECTIVITY_TESTING.md) and
  [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md).
- Config changes: `ocx remote config --set ...` verifies the live companion's
  admin reload and fails (telling you to restart) if a running companion cannot
  apply or acknowledge the new policy. A successful reload closes active SSE
  streams so devices reconnect under the new scopes/allowlist. See
  [SENSITIVE_SCOPES.md](SENSITIVE_SCOPES.md).

## Audit

Remote events are appended to `~/.local/state/ocx/log/remote.jsonl` (5 MiB
rotation) and are redacted for code/token/signature/password fields.
`ocx remote logs` shows the recent tail. The general OCX security audit remains
separate under `ocx security logs`.

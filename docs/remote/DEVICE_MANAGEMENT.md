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

`ocx remote devices` shows name, device ID, platform, active/revoked status and
last successful request. IDs are stable and appear on Android in Settings.

Revocation is server-side: the public key is removed from the device registry
and the next signed request returns 401. Removing the Android app alone does
not revoke the device on the host.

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
  `policy.terminal`.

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
2. closes the public and admin listeners;
3. expires pending pairings;
4. sets mode `disabled` and disables the tunnel;
5. leaves the OpenCode server, projects, sessions and device registry intact.

Existing device records can reconnect after `ocx remote start`; use
`ocx remote devices revoke` when access should not return.

## Rotation

- Pair again to create a new device key; revoke the old device.
- Rotate the OpenCode server password through the service configuration and
  restart the service/companion if the host credential is suspect.
- The companion's server identity key is generated on first use at
  `server-key.pem`. Replacing it changes the fingerprint and invalidates QR
  assumptions; devices should re-pair.

## Audit

Remote events are appended to `~/.local/state/ocx/log/remote.jsonl` (5 MiB
rotation) and are redacted for code/token/signature/password fields.
`ocx remote logs` shows the recent tail. The general OCX security audit remains
separate under `ocx security logs`.

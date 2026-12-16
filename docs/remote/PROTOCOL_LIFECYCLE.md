# Remote protocol lifecycle and migration policy

## Connection lifecycle

| State | Meaning | Exit |
| --- | --- | --- |
| `disconnected` | No active device session | pairing or restore |
| `connecting` | Health and identity checks running | `online`, `offline` |
| `online` | Signed requests and SSE available | network loss, revoke, shutdown |
| `degraded` | SSE dropped and three session probes failed; app still retries with backoff | reconnect (`online`) or route restart |
| `offline` | Last connection failed, credential expired or device revoked; app retries foreground connect when a saved connection exists | reconnect or re-pair |
| `revoked` | Host revoked the device (401) | new pairing only |

The Android client must revalidate the saved base URL and pinned server
fingerprint before every reconnect. A server fingerprint change is a hard
failure, not a prompt to trust the new key.

## Pairing lifecycle

1. Host creates a single-use, five-minute offer and displays the QR.
2. Device posts the pairing code and its P-256 SPKI public key.
3. Host records a pending request; the code is burned only after request
   validation succeeds, before approval.
4. Owner approves or rejects into a device with an expiry.
5. Device polls with its 256-bit token (per-pairing-ID budget 120/min) and
   verifies the signed server proof bound to the code, device ID, device key,
   timestamp and QR fingerprint. A terminal result (approved/rejected/expired)
   is delivered once; the pending row and poll token are then consumed.

Expired offers and requests are never reactivated. Pending requests are capped
(16); a full queue rejects new attempts rather than evicting an owner-visible
request. Pairing attempts are limited per code hash (5/min) and public pairing
bodies to 64 KiB. `pairing=off` blocks public `POST /v1/pair` (403
`pairing_disabled`) and admin approval, clears outstanding offers and expires
pending requests on config reload, and hides pending lists. Pending offers and
requests are memory-only: a companion restart drops them and the phone receives
404 `pairing_expired`; device records persist. Expired Android connections and
Keystore entries are pruned at startup.

## Restart and replay boundary

The companion's nonce cache is memory-only. To keep a captured pre-restart
signed request from replaying while the cache is empty, authentication rejects
any request whose signed timestamp predates the current companion start instant
(`before-start`). Timestamps are still constrained to ±120 seconds of host
clock. Clients automatically retry with a fresh timestamp; a device whose clock
is behind by N seconds may see transient rejection for up to N seconds after a
restart. Rate-limit counters also reset on restart; devices, revocations, scopes,
expiry and the server identity key persist.

## Event stream

SSE event frames are:

```text
event: hello
data: {"protocol":1,"projectID":"...","at":"..."}

data: {"type":"...","data":{...},"location":{...}}
```

Heartbeats are comment frames. The server filters events to the project roots
and session IDs already authorized for that stream. A stream requires the
`sessions` capability, is capped per device (4; slot reserved synchronously
before awaits), closes slow consumers, and closes at device `expiresAt`, on
device revocation, on host shutdown, and when a config reload changes
policy/allowlist (forcing reconnect under current scopes). Approval-bearing
events re-check the current effective approvals scope at dispatch. The Android
client reconnects with backoff (1s→15s cap) and reloads authoritative state; it
never treats a disconnected stream as complete. Cross-session
permission/form events from the project stream are isolated from the open chat
and its notifications.

## Compatibility

- Protocol version is in health, pairing identity and the `hello` frame.
- Unknown event types are ignored by clients.
- Additive fields are allowed within v1; removing, renaming or changing meaning
  requires a new protocol version and a migration note.
- Engine compatibility: the companion requires upstream minor `2.4` (tested
  `2.4.3`). Upgrade/rollback procedures, Android app upgrade rules,
  version gates and device de-registration are in
  [COMPATIBILITY_AND_UPGRADES.md](COMPATIBILITY_AND_UPGRADES.md).
- The route/capability fixture is `docs/remote/protocol-v1.json`; the contract
  test fails if a documented route resolves to a different scope.

## Migration and rollback

| Data | Migration | Rollback |
| --- | --- | --- |
| Remote config | schemaVersion + validated defaults | keep previous file; disable mode |
| Device records | atomic JSON write; invalid expiry rejected | revoke all and re-pair |
| Android connections | validate URL/fingerprint; prune expired | delete connection and key |
| Index database | versioned rebuild on schema change | rebuild from repository |
| Memory database | versioned rebuild/export before change | restore export |
| Session metadata | upstream-owned; never rewritten in place | upstream migration/backup |
| Release manifests | versioned and signed | previous signed artifact |

Never silently ignore a failed capability, signature, expiry or migration
check. The safe fallback is to deny access and require re-pairing or a clean
rebuild.

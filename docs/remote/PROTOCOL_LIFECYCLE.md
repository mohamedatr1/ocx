# Remote protocol lifecycle and migration policy

## Connection lifecycle

| State | Meaning | Exit |
| --- | --- | --- |
| `disconnected` | No active device session | pairing or restore |
| `connecting` | Health and identity checks running | `online`, `offline` |
| `online` | Signed requests and SSE available | network loss, revoke, shutdown |
| `offline` | Last connection failed or credential expired | reconnect or re-pair |
| `revoked` | Host revoked the device | new pairing only |

The Android client must revalidate the saved base URL and pinned server
fingerprint before every reconnect. A server fingerprint change is a hard
failure, not a prompt to trust the new key.

## Pairing lifecycle

1. Host creates a single-use, five-minute offer and displays the QR.
2. Device posts the pairing code and its P-256 SPKI public key.
3. Host records a pending request; the code is burned before approval.
4. Owner approves or rejects into a device with an expiry.
5. Device polls with its one-use token and verifies the signed server proof
   bound to the code, device ID, device key, timestamp and QR fingerprint.

Expired offers and requests are never reactivated. Pending requests are capped;
a full queue rejects new attempts rather than evicting an owner-visible
request. Expired Android connections and Keystore entries are pruned at startup.

## Event stream

SSE event frames are:

```text
event: hello
data: {"protocol":1,"projectID":"...","at":"..."}

data: {"type":"...","data":{...},"location":{...}}
```

Heartbeats are comment frames. The server filters events to the project roots
and session IDs already authorized for that stream. A stream requires the
`sessions` capability, is capped per device, closes slow consumers, and is
closed on device revocation or host shutdown. The Android client reconnects and
reloads authoritative state; it never treats a disconnected stream as complete.

## Compatibility

- Protocol version is in health, pairing identity and the `hello` frame.
- Unknown event types are ignored by clients.
- Additive fields are allowed within v1; removing, renaming or changing meaning
  requires a new protocol version and a migration note.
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

# Remote API compatibility

Protocol version: `1`. Base path: `/v1`. Content type: JSON except SSE and file
preview.

## Transport and auth

- `GET /v1/health` — unauthenticated minimal identity; includes whether new pairing is enabled.
- `POST /v1/pair` — code + device public key.
- `GET /v1/pair/:id?token=...` — one-use poll token.
- All other public routes require `x-ocx-device`, `x-ocx-timestamp`,
  `x-ocx-nonce`, `x-ocx-signature`, `x-ocx-protocol: 1`.
- Admin routes are on a **separate loopback server**, not this surface.
- After the scope check, routes are checked against a method-aware capability matrix. A file `DELETE` requires `fs.delete` and the non-default `delete` scope; command execution requires `command.execute` plus `shell.exec`. No remote deletion route is exposed in v1.

## Routes

| Method and path | Scope | Upstream source |
| --- | --- | --- |
| `GET /v1/me` | projects | companion |
| `GET /v1/diagnostics` | projects | companion |
| `GET /v1/projects` | projects | `GET /api/project` |
| `GET /v1/projects/:id` | projects | project + worktrees |
| `GET /v1/projects/:id/worktrees` | projects | `GET /api/worktree` |
| `GET /v1/projects/:id/sessions` | sessions | `GET /api/session` |
| `POST /v1/projects/:id/sessions` | sessions | `POST /api/session` |
| `GET /v1/projects/:id/agents` | sessions | `GET /api/agent` |
| `GET /v1/projects/:id/models` | sessions | `GET /api/model` |
| `GET /v1/projects/:id/commands` | commands | `GET /api/command` |
| `GET /v1/projects/:id/files?path=` | files | `GET /api/fs/list` (project roots only) |
| `GET /v1/projects/:id/file?path=` | files | `GET /api/fs/read/*` (project roots only) |
| `GET /v1/projects/:id/host/roots` | files | local host roots; requires `filesystem=host` |
| `GET /v1/projects/:id/host/files?path=` | files | local absolute path; requires `filesystem=host` |
| `GET /v1/projects/:id/host/file?path=` | files | local absolute path; requires `filesystem=host` |
| `POST /v1/projects/:id/host/folder` | files | create one folder; requires `filesystem=host` |
| `GET /v1/projects/:id/git/status` | diff | `GET /api/vcs/status` |
| `GET /v1/projects/:id/git/diff?mode=` | diff | `GET /api/vcs/diff` |
| `GET /v1/projects/:id/approvals` | approvals | `GET /api/permission/request` |
| `GET /v1/projects/:id/events` | sessions | `GET /api/event` |
| `GET /v1/projects/:id/sessions/:sid` | sessions | `GET /api/session/:sid` |
| `GET /v1/projects/:id/sessions/:sid/messages` | sessions | `GET /api/session/:sid/message` |
| `POST /v1/projects/:id/sessions/:sid/prompt` | chat | `POST /api/session/:sid/prompt` |
| `POST /v1/projects/:id/sessions/:sid/interrupt` | chat | `POST /api/session/:sid/interrupt` |
| `POST /v1/projects/:id/sessions/:sid/command` | commands | `POST /api/session/:sid/command`; explicit non-default host scope; templates can shell-interpolate |
| `GET /v1/projects/:id/sessions/:sid/forms` | approvals | `GET /api/session/:sid/form` |
| `POST /v1/projects/:id/sessions/:sid/forms/:fid/reply` | approvals | `POST /api/session/:sid/form/:fid/reply` |
| `DELETE /v1/projects/:id/sessions/:sid/forms/:fid` | approvals | `DELETE /api/session/:sid/form/:fid` |
| `POST /v1/projects/:id/sessions/:sid/agent` | models | `POST /api/session/:sid/agent` |
| `POST /v1/projects/:id/sessions/:sid/model` | models | `POST /api/session/:sid/model` |
| `POST /v1/projects/:id/sessions/:sid/fork` | sessions | `POST /api/session/:sid/fork` |
| `GET /v1/projects/:id/sessions/:sid/diff` | diff | `GET /api/session/:sid/diff` |
| `GET /v1/projects/:id/sessions/:sid/permissions` | approvals | `GET /api/session/:sid/permission` |
| `POST /v1/projects/:id/sessions/:sid/permissions/:rid/reply` | approvals | `POST /api/session/:sid/permission/:rid/reply` |

Admin-only loopback routes include pairing approval, device rename, single
revoke, revoke-all and shutdown. They are not part of the public `/v1` surface.

## Request validation

- JSON object required for JSON POSTs; body <= 2 MiB.
- Project IDs, session IDs, permission IDs and message IDs are never accepted
  as filesystem paths.
- Project file paths: relative only, no NUL, no `..`; resolved inside the
  project canonical/worktree roots and checked with realpath.
- Host file paths: absolute only, no NUL; resolved with realpath and constrained
  to enumerated local roots. Host filesystem mode must be enabled by explicit
  host policy (`filesystem=host`). Folder creation validates the basename and
  creates one non-recursive directory under an existing allowed parent.
- Host file reads are capped at 2 MiB per preview; binary files return base64.
- Pairing prints both a terminal QR and a high-contrast SVG at
  `~/.local/state/ocx/remote/pairing-qr.svg`; the SVG is overwritten for each
  new single-use offer and is written with owner-only permissions.
- Prompt: 1–100,000 characters; client message ID must match the upstream
  message format; attachments/mentions are rejected in protocol v1.
- Permission decisions: `once`, `always` (requires `confirm: true`) or
  `reject`.
- Model reference: `{providerID, id, optional variant}`; unknown models are
  rejected by upstream.
- Rate limits (60-second sliding window, in-memory, reset on restart):
  - `POST /v1/pair` body gate: 1200 per client address/minute (64 KiB body cap);
  - pairing code attempts: 5 per normalized code hash/minute;
  - `GET /v1/pair/:id`: 120 per pairing ID/minute (supports ~1 Hz phone polls);
  - signed/routed requests: 1200 per device ID/minute, checked from the
    validated header/device envelope before the body is buffered;
  - malformed/unauthorized envelopes (missing headers, bad timestamp/nonce/
    signature shape, unknown/revoked/expired device, or signature failure after
    body read): 1200 per client address/minute before returning 401/validation;
  - admin pair-offer creation: 20/minute.
  In tunnel mode OpenTunnel does not forward client identities, so the public
  address is the companion loopback address; pairing and signed-request budgets
  are therefore keyed by code hash, pairing ID and device ID rather than shared
  per-address buckets.
- A signed request whose timestamp predates the companion's current start
  instant is rejected with 401 after a restart even if its nonce is not in the
  new in-memory cache. Phones retry with a fresh timestamp; a device clock behind
  by N seconds may see transient rejection for up to N seconds after restart
  within the ±120s skew allowance. This blocks pre-restart replay within the
  skew window.
- Pending pairing requests and offers are memory-only. If the companion
  restarts while a phone is waiting, `GET /v1/pair/:id` returns HTTP 404 with
  `error.code = "pairing_expired"` and a message stating the request expired or
  the companion restarted. Device records persist and do not need re-pairing.
  Terminal pairing status is delivered once: after an `approved`, `rejected` or
  `expired` result is returned, the poll token/pending row is consumed
  (subsequent polls return `pairing_expired`). An approved response includes the
  device record once and never exposes later revocation state through the poll.
- `pairing=off` blocks `POST /v1/pair` (HTTP 403 `pairing_disabled`) and admin
  approval, invalidates outstanding offers and pending requests on admin config
  reload, and hides pending requests from admin status/list endpoints.
- Admin config reload updates in-memory policy and closes all active SSE
  streams so devices reconnect and re-evaluate scopes/allowlists; per-stream
  timers also close streams at device expiry. `ocx remote config --set ...`
  reports failure if a live companion cannot reload or does not answer admin.
- Project file preview enforces the 2 MiB cap before reading (stat + bounded
  upstream raw read) and applies the sensitive-name filter to both the requested
  relative path and the canonical `realpath` target, so symlink aliases cannot
  expose `.env`/credential files. Host filesystem mode additionally denies
  companion/engine credential state directories and `service*.json`,
  `runtime.json`, `server-key.pem`, and `devices.json` basenames.
- Host-directory session creation (`POST …/sessions` with a `directory` field)
  requires both host access policy `filesystem=host` and the device `files`
  scope in addition to `sessions`.

## Event stream

`GET /v1/projects/:id/events` returns `text/event-stream`:

```text
retry: 3000
event: hello
data: {"protocol":1,"projectID":"...","at":"..."}

: heartbeat 177...

data: {"id":"evt_...","type":"session.text.delta",...}
```

Only events for the authorized project/session set are forwarded. The stream is
volatile: reconnect and reload REST state. No event ID replay/cursor is claimed.

## Compatibility gate

The companion reads the existing engine service registration, checks
`/api/info`, and requires upstream minor `2.4`. The tested exact version is
`2.4.3`. The remote API depends on documented endpoints from that revision;
it does not rely on undocumented upstream fields for authentication or session
mutation. Event payloads are forwarded opaquely and only inspected for
`type`, `location.directory`, `sessionID` and `permission` fields; Android
renders known message types and skips unknown ones.

## Explicitly unsupported in v1

Terminal/PTY proxy, file writes, Git mutations, worktree create/remove,
attachment upload, push notifications, remote device administration from
Android, multiple simultaneous computers in one screen (saved connections are
supported but one is active), and automatic prompt resend after an ambiguous
network result.

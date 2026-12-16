# OCX Remote — Compatibility, Upgrades, and Device De-registration

This document defines what versions work together, how to upgrade the host and
the Android app safely, how rollback behaves, and how to de-register/revoke
devices completely.

## Compatibility matrix

| Component | Current release | Compatibility rule |
| --- | --- | --- |
| OCX host / companion | `1.0.0` (see [RELEASE.md](RELEASE.md) and root `RELEASE_READINESS.md` for exact artifacts) | Companion requires OCX-owned runtime; `/v1` protocol version `1` |
| Pinned engine | `2.4.3` (`4e517ca4987fd57daffef1b47dd16c31c165b114`) | Companion checks the engine minor is `2.4` at startup (`/api/info`); other minors fail closed |
| Remote protocol | `1` | In `docs/remote/protocol-v1.json`; additive changes stay in v1; breaking route/scope/signature changes need a new protocol version |
| Android app | `dev.ocx.remote`, versionName `1.0.0`, versionCode `4` | Speaks protocol `1`; minSdk 26, target/compileSdk 35; requires HTTPS (system CA) or allowed private-route HTTP |

### Supported combinations

| Host/companion | Android app | Result |
| --- | --- | --- |
| Protocol 1, engine 2.4.x (tested 2.4.3) | Protocol 1 | Supported (validated on physical Android and cellular by owner; see [PHYSICAL_VALIDATION.md](PHYSICAL_VALIDATION.md)) |
| Protocol 1, engine 2.4.x | Older protocol 1 app build | Supported within v1 additive compatibility; upgrade recommended for subagent/notification/paging fixes |
| Different engine minor (e.g. 2.5) | Any | Companion refuses to run until OCX/upstream compatibility is updated and tested; do not bypass the gate |
| Future protocol version | Protocol 1 app | App rejects unknown pairing/health protocol assumptions; new app build required |

**Upstream change policy:** when the pinned engine minor changes, rerun the
remote contract tests (`bun test --cwd upstream/packages/cli test/remote-auth.test.ts test/remote-contract.test.ts`
plus the live integration test when available), the Android protocol tests,
and a physical pairing/approval smoke before releasing. Treat changed event
payload assumptions or upstream route semantics as breaking until verified.

## Host upgrade procedure

1. **Back up** the OCX state directory (especially
   `~/.local/state/ocx/remote/{config.json,devices.json,server-key.pem}` and your
   OCX config/keys). Never copy these files into the repository.
2. **Stop remote access** if you want a clean shutdown:
   `ocx remote stop` (closes public/admin listeners, expires pending pairings,
   sets mode `disabled`, disables the tunnel; engine sessions and device records
   are preserved).
3. **Install** the new signed host binary/archive and verify checksums against
   the release manifest and signature.
4. **Start** the engine service if not running (`ocx service start`) and the
   companion (`ocx remote start` or re-enable the tunnel route with
   `ocx remote config --set tunnel=on` / `ocx remote pair --remote` if you use
   cross-network access).
5. **Verify** with `ocx remote doctor` and `ocx remote status`. If you added a
   new protocol requirement, re-run the remote contract tests first.
6. **Confirm** devices can still authenticate; device records and the server
   identity key survive upgrades of the same remote schema. Re-pair only when
   the device grant needs new scopes, the server key changed, or a device was
   revoked.

**Config migration:** `config.json` carries `schemaVersion: 1`; unknown/invalid
values fail closed and are never silently guessed. Always guard a downgrade by
taking a copy of the previous config/devices files.

**Server identity rotation:** replacing `server-key.pem` changes the fingerprint
and invalidates saved phone trust. All devices must remove the saved connection
and pair again; revoke the old device records explicitly.

**Config reload:** `ocx remote config --set ...` reloads a running companion and
fails loudly if it cannot verify/apply the change; a successful reload closes
active SSE streams so devices reconnect under the new policy. Saved-but-unapplied
config requires a companion restart (the CLI message states this).

**Restart timestamp guard:** after a companion restart, signed requests whose
timestamp predates the new start instant are rejected (`before-start`) so a
captured pre-restart request cannot be replayed while the nonce cache is empty.
Clients with a unchanged clock retry transparently; a phone clock behind by N
seconds may see transient rejection for up to N seconds (within the ±120s skew
window).

**Tunnel re-enable nuance:** `ocx remote stop` sets mode `disabled` and disables
the tunnel. `ocx remote start` returns to private mode (it does not read the old
tunnel intent back), so after a stop+start in tunnel deployments either run
`ocx remote config --set tunnel=on --yes` followed by `ocx remote start`, or
re-pair with `--remote`; existing paired devices then reconnect without
re-pairing. If `stop` cannot verify the running companion through its admin
endpoint it sends no signal and reports `unverified`; stop it manually before
assuming remote access is closed.

## Android app upgrade procedure

1. **Same package/signature:** install the newer release APK over the old one
   (`adb install -r` or the device installer). `dev.ocx.remote` uses the same
   project release key (`apksigner verify`), so Android performs an in-place
   update and keeps saved connections, device Keystore keys, drafts, and
   preferences.
2. **Monotonic versionCode:** release builds must increase `versionCode`
   (currently `4`). Android refuses to install an older `versionCode` over a
   newer one.
3. **Data kept:** saved connections, pinned fingerprints/server keys, Android
   Keystore aliases (`ocx_remote_key_<connectionId>`), notification preferences,
   theme, voice language, and drafts. `allowBackup=false` means no Google cloud
   backup; a device loss/reinstall requires re-pairing.
4. **What may require re-pairing:** a protocol-breaking release, a changed host
   `server-key.pem` (fingerprint mismatch is a hard failure, not a prompt),
   revoked/expired devices, or a host policy scope change you want the device to
   gain.
5. **Play/AAB:** the release workflow can produce a signed AAB for Play
   distribution. Play App Signing changes the signing identity relative to
   sideloaded project-key APKs; do not mix those installs on the same device
   without uninstalling/re-pairing. The release owner controls signing-key
   custody (see [RELEASE.md](RELEASE.md) and `docs/release-signing.md`).
6. **Debug vs release:** debug builds use `dev.ocx.remote.debug` with a separate
   application ID and can be installed beside release.

**Android rollback:** older APKs cannot install over newer `versionCode`.
Uninstall/reinstall loses local connections and Keystore keys (and thus requires
re-pairing); export nothing is currently provided via automated backup. Host
device records remain until revoked on the host.

**Current artifact:** `artifacts/ocx-remote-1.0.0.apk` (signed release APK;
see [RELEASE.md](RELEASE.md) for the exact SHA-256 and verification evidence).

## Device de-registration and revocation

De-registration has two independent sides: the **host device record** (controls
access) and the **phone's saved connection/Keystore key** (local material).

| Action | Host device record | Phone local state | Effect |
| --- | --- | --- | --- |
| `ocx remote devices revoke <device-id>` (or `--yes`) | Marked revoked; write persisted atomically; active SSE streams closed immediately | Unchanged until app removes the connection | Next signed request returns 401; re-pairing creates a brand-new device ID/key |
| `ocx remote devices revoke-all --yes` | Every device marked revoked | Unchanged | Revokes all paired phones at once |
| `ocx remote stop` | Records remain (active unless already revoked) | Unchanged | Listeners close; pending pairings expire; mode disabled; no requests possible until started again (use revoke for permanent access removal) |
| `ocx remote config --set pairing=off` | Existing devices remain active; outstanding offers cleared and pending requests expire on reload | Unchanged | No new codes can be issued; public pairing returns 403 `pairing_disabled`; pending lists hidden |
| Phone Settings → Remove this computer | Device record remains on host | Local Keystore key and saved connection deleted | Local access gone; host record must still be revoked if the phone is lost |
| Device credential reaches TTL (default 90 days) | Treated inactive by auth (`deviceActive`) | Unchanged | Requests fail; re-pair required to get a new credential |
| Host `server-key.pem` replaced | Fingerprints change | Saved fingerprint mismatch | Apps fail safely and must remove connection + re-pair; revoke old records |

Checklist for a lost/stolen phone:

1. `ocx remote devices revoke <device-id>` immediately (or `revoke-all --yes`).
2. Optionally `ocx remote stop` if remote access is not currently needed.
3. If host credentials may also be suspect, rotate the engine password, restart
   the service/companion, and re-pair trusted phones.
4. Review `ocx remote logs` for unexpected pairing/approval events.
5. Removing the Android app alone is **not** host-side revocation.

Device lifecycle details (rename, expiry, policy, audit) are in
[DEVICE_MANAGEMENT.md](DEVICE_MANAGEMENT.md) and
[PROTOCOL_LIFECYCLE.md](PROTOCOL_LIFECYCLE.md).

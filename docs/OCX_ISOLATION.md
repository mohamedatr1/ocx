# OCX / OpenCode Runtime Isolation

Date: 2026-11-30  
Verified build: `251b3d9a40` (local smoke; hosted CI run `46527195985`; release hashes in provenance)

OCX bundles the pinned OpenCode engine, but from this build it owns a separate
runtime namespace. OpenCode and OCX can run at the same time without sharing:

| Resource | OCX | OpenCode |
| --- | --- | --- |
| data / engine DB | `$XDG_DATA_HOME/ocx` | `$XDG_DATA_HOME/opencode` |
| config | `$XDG_CONFIG_HOME/ocx` | `$XDG_CONFIG_HOME/opencode` |
| state / service registration | `$XDG_STATE_HOME/ocx` | `$XDG_STATE_HOME/opencode` |
| service file | `service-ocx.json` | `service.json` |
| service port | derived `ocx` channel port | `0x70de`/`0xc0de` |
| sessions | OCX engine DB under `ocx` | OpenCode engine DB |

The compiled OCX entrypoint sets `OCX_ISOLATED=1` and `OPENCODE_CLIENT=ocx`
before importing the CLI. Patches 0025–0027 isolate global roots, service
registration/port, and the entrypoint.

## Verified smoke

With a temporary `OCX_HOME`:

```text
ocx service start
http://127.0.0.1:31804

files:
  .config/ocx/service-ocx.json
  .local/state/ocx/service-ocx.json
  .local/share/ocx/opencode.db
```

`ocx service status` reported the same port, and `ocx service stop` stopped only
the OCX service. A normal engine service uses `0x70de`/`0xc0de` and
`service.json`, so it does not replace or restart OCX.

## Profile import

Installing OCX (or running a direct binary with `OCX_IMPORT_OPENCODE=1`) copies
the existing upstream engine profileuration and provider credentials into the OCX
namespace. The import is additive and does not overwrite existing OCX files:

- `opencode.json(c)`, `cli.json`, `tui.json`, `agent/`, `command/`;
- relative plugin/skill/instruction paths are rewritten to absolute paths;
- `auth.json` and missing credential rows from the upstream engine database.

This restores provider and model entries such as `opencode-go`, but does not
share the upstream database, sessions, service registration, or runtime state.
Re-running the opt-in import adds missing credential rows; existing OCX
config files are preserved rather than overwritten.

## Notes

- Existing sessions created before isolation live in the upstream data root and
  are not copied or deleted. New OCX sessions are created in the OCX engine DB.
- `OCX_HOME`, `OCX_DATA_DIR`, `OCX_CONFIG_DIR`, `OCX_STATE_DIR`, `OCX_CACHE_DIR`
  and `OCX_TMP_DIR` control the isolated roots.
- the engine's own service remains untouched when OCX starts/stops.
- This isolation changes runtime storage only; OCX still depends on the pinned
  upstream engine code and reports it as `upstream: 2.6.7` (current `main` pin).

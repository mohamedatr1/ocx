# Ownership

OCX is built so that the person who downloads it controls the installation.

## What downloaders own

- **The binary and its data.** OCX does not require an account, a hosted workspace, or a vendor service. Indexes, memories, voice models, recordings, transcripts and configuration live in user-controlled directories.
- **The right to inspect and rebuild.** The OCX overlay, patch series and build scripts are in this repository. There is no hidden server component.
- **The right to fork.** OCX-specific code is MIT licensed. Upstream OpenCode is MIT licensed and its notices are retained.
- **The right to leave.** Export/import paths exist for project memory and index data; there is no lock-in protocol.
- **The right to self-host updates.** The updater accepts an explicit HTTPS manifest and an Ed25519 public key. Users can run their own release host and signing key. No central update channel is mandatory.
- **The right to say no.** Telemetry is absent. Network access is explicit: voice setup, the optional OSV lookup, model metadata, and an explicitly configured update endpoint.

## What OCX does not claim

- OCX is not an official OpenCode product and does not speak for the upstream maintainers.
- The OpenCode permission system is not an OS sandbox.
- A release artifact is not a warranty. The security reports and known limitations are part of the release.

## Data locations

OCX-specific data uses its own namespace:

- Windows: `%USERPROFILE%\.local\share\ocx`, `%USERPROFILE%\.config\ocx`, `%USERPROFILE%\.local\state\ocx`
- macOS/Linux: the corresponding XDG directories under `ocx`

Native OpenCode commands keep OpenCode's paths and behavior.

## Governance

See `GOVERNANCE.md`. Ownership is not a promise that every user controls the upstream project; it is a promise that OCX does not take control away from the user's installation.

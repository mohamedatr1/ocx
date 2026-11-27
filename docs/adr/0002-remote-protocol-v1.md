# ADR 0002: Version the remote protocol and capability map

## Status

Accepted.

## Context

The Android client duplicates DTOs and route semantics. Documentation alone did
not prevent a route from being authorized under the wrong scope.

## Decision

- Protocol version is part of health and handshake identity.
- `docs/remote/protocol-v1.json` records the base path and documented route
  capabilities.
- A contract test resolves every fixture route through the server's
  `routeScope` function.
- Adding or changing a route requires updating the fixture, the API
  compatibility table and the Android client in the same change.

## Consequences

The fixture is intentionally small but covers every capability family. It
fails on scope drift; it is not a substitute for end-to-end Android tests.

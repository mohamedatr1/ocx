# ADR 0004: Release trust is explicit and project-local

## Status

Accepted.

## Context

The release candidate uses a project-local signing key. Presenting that key as
an independent trust anchor would overstate supply-chain assurance.

## Decision

- Release and update signatures are verified when configured.
- The key is project-local until an independently published key and revocation
  channel exist.
- Key rotation and revocation follow `docs/release-signing.md`.
- Clients fail closed on a changed pinned public key; they never auto-accept a
  replacement.
- A missing signing key blocks release packaging when release signing is
  required.

## Consequences

Users must verify release provenance through this repository until a public
trust channel exists.

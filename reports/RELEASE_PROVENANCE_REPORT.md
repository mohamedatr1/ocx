# Release provenance report

Date: 2026-11-28

## Current artifact

- Source commit: `0ee84aa2596e35b6323823f7099f50c93a941968`
- Docs: `ea0092cdad7814e8cfcddebe00e365492621a61b`
- Build identity: `0ee84aa259`
- Host SHA-256: `2e3990d012b27398a30eadce1bfcf0dfb2ddceefbfe2500265ae909feef4eb2b`
- Six targets: signed and verified against source `ea0092c`.
- Build command: low-memory fallback (`OCX_BUILD_NO_MINIFY=1`,
  `OCX_BUILD_NO_BYTECODE=1`) because Bun 1.4.5 segfaulted with standard options.

## Android

APK/AAB hashes remain from the prior RC pipeline. They were **reused**, not
rebuilt in this worktree. Their provenance is the prior release pipeline; do not
claim a post-RC Android rebuild.

## Trust

Signing key is project-local, not an independent publisher identity. No public
key owner, rotation/revocation service, or hosted CI run for this source exists.

## Required next

Rebuild Android from this source or explicitly mark it reused; attach artifact
hashes, signing certs and build logs to a release manifest. Publish only after
hosted CI and independent review.

# Release provenance report

Date: 2026-11-28

## Current artifact

- Source commit: `b6c328aaf86e35b6323823f7099f50c93a941968`
- Docs: `ea0092cdad7814e8cfcddebe00e365492621a61b`
- Build identity: `b6c328aaf8`
- Host SHA-256: `11957b83cd0923f47fc12a89bee4f07431d4e01198e0e76a9744c42d103266e3`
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

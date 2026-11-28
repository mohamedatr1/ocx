# Release provenance report

Date: 2026-11-28

## Current artifact

- Source commit: `414e9610c86e35b6323823f7099f50c93a941968`
- Docs: `ea0092cdad7814e8cfcddebe00e365492621a61b`
- Build identity: `414e9610c8`
- Host SHA-256: `5b899fac773df3a354ba89addb48f66e2430424497b909530842446dacd09078`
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

## Machine-readable manifest

`reports/release-provenance.json` records six rebuilt host targets, the exact
source/build identity, the low-memory build reason, and Android's **reused**
status with its actual APK/AAB hashes. The host `SHA256SUMS` signature is present.

The Android hashes are identical to the prior report because the Android
artifacts were not rebuilt; this is now explicit provenance, not a rebuild claim.

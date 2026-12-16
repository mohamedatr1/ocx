> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`; exact acceptance `251b3d9a40`; hosted CI `46527195985` PASS (9/9); hosted six-target build `46520462724` PASS; local artifacts project-key signed. Physical Android, human corpus, independent review, public signing ownership and real vendor remain blocked. Historical statements below are retained.


# Release trust report — post-RC

Date: 2026-11-28

## Current identity

- Version: `1.0.0-rc.1`
- Host build: `251b3d9a40`
- Host SHA-256: `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`
- Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`
- Six targets rebuilt from source `251b3d9a40`; signed with the project-local key and identity-verified.
- Android APK/AAB signed with a project-local key.

## Provenance

- Source identity is recorded in `ocx version --json` and release manifests.
- Acceptance now records HEAD, branch, dirty flag, upstream pin and OCX version.
- The current release artifact is built from `251b3d9a40`; acceptance evidence is
  bound to clean code commit `251b3d9a40` (docs-only commits follow).
- `OCX_BUILD_COMMIT` is supplied by the build pipeline. It must match the
  checked-out commit; the release verifier checks artifact identity.

## Trust limits

1. The Ed25519 release key is **project-local**, not an independent publisher
   identity.
2. No key rotation drill, public key owner, revocation service or transparency
   log exists.
3. No independent security or speech review exists.
4. No public signed update channel is configured in this build.
5. The Android signing key is local and not an independent publisher identity.
6. Hosted CI is green (`46527195985`); hosted assembly/signing still lacks the
   repository signing secret.

## Update and rollback

- Update manifests must use HTTPS and signatures; unsigned manifests are rejected.
- Staging/activation/rollback paths exist; rollback requires the previous signed
  artifact and compatible schema.
- Never auto-accept a changed release public key.
- Do not point an older binary at a newer database schema.

## Reproducible release procedure

```text
git checkout <clean commit>
bun install --frozen-lockfile
bun install --cwd upstream --frozen-lockfile
bun run upstream
bun run apply
bun run check
bun run acceptance       # require identity.dirty == false
OCX_BUILD_COMMIT=<commit> OCX_RELEASE_SIGNING_KEY=... OCX_RELEASE_PUBLIC_KEY=... bun run build --all --package
bun run verify:release
```

## Verdict

Release candidate only. The signing chain is real but project-local; it is not
evidence of independent publisher trust. Do not promote to `1.0.0` until independent review, hardware,
signing-ownership and trust-channel gates close.

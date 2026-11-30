> **Historical report.** Current status: artifact `a08e1b0a38`, exact acceptance `27bff798`, 263 OCX tests, INTERNAL VALIDATION READY. See `reports/FINAL_REPORT.md`.

# Release trust report — post-RC

Date: 2026-11-28

## Current identity

- Version: `1.0.0-rc.1`
- Host build: `414e9610c8`
- Host SHA-256: `5b899fac773df3a354ba89addb48f66e2430424497b909530842446dacd09078`
- Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`
- Six targets rebuilt from post-RC source `414e9610c8` with the low-memory build fallback; signed and identity-verified.
- Android APK/AAB signed with a project-local key.

## Provenance

- Source identity is recorded in `ocx version --json` and release manifests.
- Acceptance now records HEAD, branch, dirty flag, upstream pin and OCX version.
- The post-RC release artifact is built from `414e9610c8`; acceptance evidence is
  bound to clean code commit `5c83b75` (docs-only commits follow).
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
6. CI reproducibility for the final worktree is unproven; hosted CI evidence is
   absent.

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
evidence of independent publisher trust. Do not promote to `1.0.0` until CI,
independent review and trust-channel gates close.

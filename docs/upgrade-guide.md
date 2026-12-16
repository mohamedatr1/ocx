# Upgrade guide

## Upgrading OCX

1. Read the OCX changelog and the release manifest.
2. Check the update channel:

   ```sh
   ocx update --check
   ```

   OCX checks its own GitHub release manifest by default. A self-hosted mirror
   can be selected with `update.endpoint`; only use a trusted HTTPS manifest.
3. Download/stage and activate:

   ```sh
   ocx update --stage   # verify and stage without replacing the running executable
   ocx update --yes     # activate when ready
   ```

   Verification covers strict semver, platform, SHA-256, size, executable magic and optional Ed25519 signature. Activation keeps a `.previous` copy. Windows schedules the swap through a detached WMI process after the running process exits; the swap and rollback were verified with a test executable.
4. Roll back:

   ```sh
   ocx update --rollback
   ```
5. Verify:

   ```sh
   ocx version
   ocx doctor
   ```

An OCX update never updates an upstream installation and never deletes OCX user data.

## Syncing the upstream engine

OCX tracks a pinned upstream commit. Do not merge `dev` directly into a release.

1. Read upstream release notes and security advisories.
2. Update `upstream.lock` with the new version, commit, date and verification status.
3. Create a dedicated upstream-sync branch.
4. Merge/rebase the pinned upstream into it; resolve conflicts explicitly.
5. Re-apply local patches listed in `docs/upstream/local-patches.md` (especially the `update` command collision and build binary parameterization).
6. Run:
   - `bun install --frozen-lockfile`
   - `bun run lint`
   - `bun run typecheck` on all supported platforms
   - `packages/ocx` tests
   - `packages/cli` contract tests and the upstream CLI suite
   - security audit and dependency scan
   - cross-platform build, package and install/update/rollback tests
7. Record the review in `reports/upstream-diff-review.md` and only then release.

## Data migrations

OCX databases apply transactional migrations with a backup. Downgrading to an older OCX build that cannot read a newer schema fails with a clear error; it does not reset the database. Export memory first if a downgrade is unavoidable.

## Compatibility promises

- Native commands remain available; the only intentional collision is `update`, documented above and reachable through `ocx native`.
- OCX data lives under its own roots and is not migrated into the upstream application.
- Breaking OCX command or config changes require a semver major/minor note and a changelog entry.

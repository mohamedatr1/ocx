# Upstream synchronization policy

OCX tracks an immutable upstream commit in `upstream.lock`. It does not merge a moving branch automatically.

## Rules

1. Never merge upstream `dev` into the OCX release branch automatically.
2. Every sync starts from a recorded tag/commit and updates `upstream.lock` with the version, full SHA, date, license and tag verification status.
3. Read upstream release notes and security advisories before merging.
4. Merge into a dedicated upstream-sync branch. Keep OCX commits separable.
5. Re-apply local patches recorded in `local-patches.md`; do not silently drop one.
6. Re-run compatibility and security gates.
7. Review the diff for changes to session, provider, permission, MCP, LSP, plugin, TUI and server APIs.
8. Merge only after all gates pass.

## Gates

- Frozen install and lockfile review.
- Lint and typecheck on every supported platform.
- Upstream CLI suite plus OCX contract tests.
- OCX unit/integration tests.
- Build and smoke test each release target.
- Security audit, dependency scan, license review, SBOM.
- `upstream.lock` matches the checkout.

## Local patches

See `docs/upstream/local-patches.md`. Current categories:

- Windows path normalization in `script/check-greys.ts`;
- OCX command registration and handler mapping;
- parameterized binary name and OCX build defines;
- the `update` command collision policy;
- host-builtin plugin injection for the TUI;
- the bundled models.dev snapshot export.

## Maintainer commands

```sh
bun run upstream
bun run apply
bun run check
bun run build
bun run build --all
bun run package
```

## Commands

```sh
ocx upstream status
ocx upstream check
ocx upstream changelog --limit 50
```

`check` is read-only (`git ls-remote`) and does not fetch or merge. `changelog` shows local commits since the pinned commit.


## Version identity

`version.json` is the single machine-readable identity for OCX, pinned upstream,
Android `versionCode`/`versionName`, and the remote protocol. `bun run
verify:identity` (also part of `bun run check`) fails if any of those sources
disagree. Update the manifest, the source that owns the value, and the release
notes in the same change.

# Governance

OCX is a community-owned overlay project, not a hosted service.

## Principles

1. **Local first.** No telemetry, no mandatory account, no mandatory cloud.
2. **Small upstream surface.** Upstream OpenCode stays pinned and generated. OCX code lives in `overlay/`; upstream edits are reviewed patches with an explicit allowlist.
3. **Reproducible releases.** Build from the pinned commit, publish checksums and an SBOM, and sign releases when a key is available.
4. **Forkable by default.** MIT licensing, complete source, and no proprietary runtime requirement.
5. **Honest status.** Unverified platforms and known limitations are reported as such.

## Maintainers

Maintainers are listed in the repository's release notes and `CODEOWNERS` when a hosting organization is chosen. Maintainer actions are limited to the repository, release channel and signing keys; they do not grant access to a user's local data.

## Changes to upstream files

Only the files listed in `scripts/verify-separation.ts` may be patched. A new upstream change requires:

1. a written reason in the patch header or `docs/upstream/local-patches.md`;
2. a regression test or a documented manual check;
3. a successful `bun run verify:separation` and a clean overlay build;
4. review by a maintainer who did not author the patch.

## Releases

- Release artifacts are built from a tagged commit and the pinned upstream commit.
- Checksums and the CycloneDX SBOM are published with the artifacts.
- Signing is optional for local/self-hosted channels and required for an official channel.
- A release key is not an ownership claim over downloaded copies.
- Security fixes may be released before a scheduled minor release.

## Security

Report vulnerabilities through the repository's private security advisory. Do not publish exploit details in an issue. Maintainers will coordinate with upstream when a defect is inherited from OpenCode.

## Upstream relationship

OCX is independent. It may carry patches that upstream has not accepted. Upstream maintainers are not responsible for OCX releases, and OCX maintainers do not speak for upstream.

# Upstream baseline

This document records the immutable upstream source that OCX is built on. It is evidence, not a plan.

## Identity

| Field | Value |
| --- | --- |
| Product | OCX (OpenCode eXtended) |
| Upstream repository | https://github.com/anomalyco/opencode |
| Baseline release | `v2.4.3` |
| Baseline version | `2.4.3` |
| Commit | `4e517ca4987fd57daffef1b47dd16c31c165b114` |
| Commit date | 2026-11-23T14:55:43Z |
| Commit subject | `release: v2.4.3` |
| Acquisition date | 2026-11-24 |
| License | MIT, Copyright (c) 2025 opencode |
| Declared Bun version | `1.4.4` (`packageManager` in the root `package.json`) |
| Bun used for OCX builds | 1.4.4, downloaded from the official `oven-sh/bun` release and verified against `SHASUMS256.txt` |

`upstream.lock` contains the same data in machine-readable form.

## Acquisition command and verification

```sh
curl -L -o opencode-v2.4.3.tar.gz \
  https://codeload.github.com/anomalyco/opencode/tar.gz/refs/tags/v2.4.3
tar -xzf opencode-v2.4.3.tar.gz
# cross-check the tag target through the GitHub commit API / git ls-remote
git ls-remote --tags https://github.com/anomalyco/opencode.git refs/tags/v2.4.3
```

Observed:

```text
$ git ls-remote --tags https://github.com/anomalyco/opencode.git refs/tags/v2.4.3
4e517ca4987fd57daffef1b47dd16c31c165b114	refs/tags/v2.4.3

# GitHub commit API: commit 4e517ca4... = "release: v2.4.3"
```

The Git tag `v2.4.3` is a **lightweight tag** that points directly at a commit. It is not an annotated, signed tag, and `git tag -v v2.4.3` reports:

```text
error: v2.4.3: cannot verify a non-tag object of type commit.
```

Therefore no cryptographic tag signature verification was possible. This is recorded as a limitation. Release binary checksums are published in the upstream release assets (`SHA256SUMS`), but OCX builds from source rather than from those binaries.

## Source archive

The GitHub-generated source archive for the tag was downloaded and hashed during acquisition:

- URL: `https://api.github.com/repos/anomalyco/opencode/tarball/v2.4.3`
- Size: 94,276,061 bytes
- SHA-256: `d91c6b946249011ba86a93442daf0b4ffff7da2bb88d0260df265acc172e8c14`

## Working tree caveat on Windows

The upstream repository tracks several symbolic links (for example `packages/app/src/custom-elements.d.ts` and files under `packages/app/public`). The acquisition machine does not hold the Windows "Create symbolic links" privilege, so Git materialized those entries as small text files containing the link target. This is a property of a Windows checkout without `SeCreateSymbolicLinkPrivilege`, not a source modification. It can affect checks that import those paths; it does not affect the OCX CLI, which does not ship the web UI.

The OCX fork keeps `core.symlinks=false` and treats the limitation as an environment constraint. CI must run on a platform (or with a checkout configuration) where the symlinks are real before release artifacts that include the web UI are produced.

# Upstream baseline

This document records the immutable upstream source that OCX is built on. It is evidence, not a plan.

## Identity

| Field | Value |
| --- | --- |
| Product | OCX (OpenCode eXtended) |
| Upstream repository | https://github.com/anomalyco/opencode |
| Baseline release | `v2.6.7` |
| Baseline version | `2.6.7` |
| Commit | `e78283a2217c8c7501c5b45a4687ab1781f8e8c2` |
| Commit date | 2026-12-22T08:36:28Z |
| Commit subject | `release: v2.6.7` |
| Acquisition date | 2026-12-23 |
| License | MIT, Copyright (c) 2025 opencode |
| Declared Bun version | `1.4.4` (`packageManager` in the root `package.json`) |
| Bun used for OCX validation | 1.4.4 in CI; 1.4.5 on the sync workstation |

`upstream.lock` contains the same data in machine-readable form.

## Acquisition command and verification

```sh
curl -L --retry 3 -o opencode-v2.6.7.tar.gz \
  https://codeload.github.com/anomalyco/opencode/tar.gz/refs/tags/v2.6.7
tar -xzf opencode-v2.6.7.tar.gz
# cross-check the tag target through the GitHub commit API / git ls-remote
git ls-remote --tags https://github.com/anomalyco/opencode.git refs/tags/v2.6.7
```

Observed:

```text
$ git ls-remote --tags https://github.com/anomalyco/opencode.git refs/tags/v2.6.7
e78283a2217c8c7501c5b45a4687ab1781f8e8c2	refs/tags/v2.6.7

# GitHub commit API: commit e78283a2... = "release: v2.6.7"
```

The Git tag `v2.6.7` is a **lightweight tag** that points directly at a commit. It is not an annotated, signed tag, and `git tag -v v2.6.7` reports:

```text
error: v2.6.7: cannot verify a non-tag object of type commit.
```

Therefore no cryptographic tag signature verification was possible. This is recorded as a limitation. Release binary checksums are published in the upstream release assets (`SHA256SUMS`), but OCX builds from source rather than from those binaries.

## Source archive

The GitHub-generated source archive for the tag was downloaded and hashed during acquisition:

- URL: `https://api.github.com/repos/anomalyco/opencode/tarball/v2.6.7`
- Size: 125,133,827 bytes
- SHA-256: `0f77d5d2b259c8149bc89bbb5ef4d18cc659f336c64bca553aa8f103f2ef1f1c`

## Working tree caveat on Windows

The upstream repository tracks several symbolic links (for example `sdks/vscode/images/icon.png` and files under `services/site/public`). The acquisition machine does not hold the Windows "Create symbolic links" privilege, so Git materialized those entries as small text files containing the link target. This is a property of a Windows checkout without `SeCreateSymbolicLinkPrivilege`, not a source modification. It can affect checks that import those paths; it does not affect the OCX CLI, which does not ship the web UI.

The OCX fork keeps `core.symlinks=false` and treats the limitation as an environment constraint. CI must run on a platform (or with a checkout configuration) where the symlinks are real before release artifacts that include the web UI are produced.

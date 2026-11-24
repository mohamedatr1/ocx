# Upstream baseline

This document records the immutable upstream source that OCX is built on. It is evidence, not a plan.

## Identity

| Field | Value |
| --- | --- |
| Product | OCX (OpenCode eXtended) |
| Upstream repository | https://github.com/anomalyco/opencode |
| Baseline release | `v2.4.1` |
| Baseline version | `2.4.1` |
| Commit | `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| Commit date | 2026-11-23T14:55:43Z |
| Commit subject | `release: v2.4.1` |
| Acquisition date | 2026-11-24 |
| License | MIT, Copyright (c) 2025 opencode |
| Declared Bun version | `1.4.4` (`packageManager` in the root `package.json`) |
| Bun used for OCX builds | 1.4.4, downloaded from the official `oven-sh/bun` release and verified against `SHASUMS256.txt` |

`upstream.lock` contains the same data in machine-readable form.

## Acquisition command and verification

```sh
git clone --depth 1 --branch v2.4.1 https://github.com/anomalyco/opencode.git
cd ocx
git status --short
git rev-parse HEAD
git describe --tags --exact-match
```

Observed:

```text
$ git rev-parse HEAD
6f0514052a3c859894ad01bb14cc14dda1e44b96

$ git describe --tags --exact-match
v2.4.1

$ git status --short
(clean except for locally added OCX files)
```

The Git tag `v2.4.1` is a **lightweight tag** that points directly at a commit. It is not an annotated, signed tag, and `git tag -v v2.4.1` reports:

```text
error: v2.4.1: cannot verify a non-tag object of type commit.
```

Therefore no cryptographic tag signature verification was possible. This is recorded as a limitation. Release binary checksums are published in the upstream release assets (`SHA256SUMS`), but OCX builds from source rather than from those binaries.

## Source archive

The GitHub-generated source archive for the tag was downloaded and hashed during acquisition:

- URL: `https://api.github.com/repos/anomalyco/opencode/tarball/v2.4.1`
- Size: 79,679,113 bytes
- SHA-256: `b23a2c9ff84d103c87997f32dc761c4068d16565baf3dd80b2a2269ccf037515`

## Working tree caveat on Windows

The upstream repository tracks several symbolic links (for example `packages/app/src/custom-elements.d.ts` and files under `packages/app/public`). The acquisition machine does not hold the Windows "Create symbolic links" privilege, so Git materialized those entries as small text files containing the link target. This is a property of a Windows checkout without `SeCreateSymbolicLinkPrivilege`, not a source modification. It can affect checks that import those paths; it does not affect the OCX CLI, which does not ship the web UI.

The OCX fork keeps `core.symlinks=false` and treats the limitation as an environment constraint. CI must run on a platform (or with a checkout configuration) where the symlinks are real before release artifacts that include the web UI are produced.

# Third-party notices

OCX is an MIT-licensed overlay repository. It builds on and bundles third-party
packages; this file summarizes the non-MIT-style notices relevant to released
artifacts. Full license texts are supplied by each package (in the pinned
`upstream/` install and in the upstream project repositories) and the generated
SBOM lists the dependency inventory. This summary is not legal advice.

## Bundled runtime components requiring notices

| Component | License | Source |
| --- | --- | --- |
| `@opentui/core` native binaries (`@opentui/core-<platform>`) | MIT AND LGPL-2.1-or-later; additional component notices are shipped in the package (`LICENSE`, `LICENSE-FFMPEG`, `LICENSE-GHOSTTY`, etc.) | `https://github.com/anomalyco/opentui` |
| `caniuse-lite` | CC-BY-4.0 (attribution) | `https://github.com/browserslist/caniuse-lite` |
| `spdx-exceptions` | CC-BY-3.0 (attribution) | `https://github.com/kemitchell/spdx-exceptions.json` |
| `@opencode/*` / OpenCode upstream | MIT (upstream `LICENSE`) | `https://github.com/anomalyco/opencode` |
| Geist / Geist Mono (Android app) | SIL Open Font License 1.1 (`remote/android/third_party/geist-OFL.txt`) | bundled in app |
| IBM Plex Mono (Android app) | SIL Open Font License 1.1 (`remote/android/licenses/OFL-IBM-Plex-Mono.txt`) | bundled in app |
| whisper.cpp / optional models / Piper | MIT / per-model licenses (optional external downloads, not redistributed unless documented) | `docs/optional-assets.md` |

## Not redistributed in OCX binaries

- `@anthropic-ai/claude-agent-sdk` (Anthropic PBC, `SEE LICENSE IN LICENSE.md`)
  is externalized from the OCX build by patch
  `0030-exclude-proprietary-claude-sdk.patch`. The optional Claude Agent
  provider requires the user to install that SDK separately under Anthropic's
  terms and reports the upstream "not installed" message otherwise.

For Android, `dev.ocx.remote` bundles the Geist and IBM Plex Mono fonts under
the SIL Open Font License 1.1; all other dependencies are listed in the
Gradle/Android SBOM and their respective licenses.

# Dependency license policy

`bun run license:audit` inspects the installed upstream dependency graph and
writes `reports/license-audit.json`.

- Allowed: MIT, ISC, Apache-2.0, BSD-2/3-Clause, 0BSD, BlueOak-1.0.0, Unlicense,
  CC0-1.0, Python-2.0 and MPL-2.0.
- Review: GPL/AGPL/LGPL/EUPL/CC-BY-SA and unknown or missing license metadata.
- `--strict` exits non-zero if any package requires review.
- The release owner must resolve every review finding before publishing; a
  generated SBOM is not a legal opinion.
- Optional voice/model assets are governed by the optional-asset policy and
  must not be redistributed without their license.

Current local inventory: 19 top-level linked packages audited, all allowed. The
upstream lockfile contains a larger transitive graph; a full registry/license
scan still needs a clean install and network access.

## 1.0.0 license review (2026-12-16)

The bundled-graph's four previously "unknown/review" license expressions were
classified for the 1.0.0 release; this is an engineering classification with
notices, **not a legal opinion**:

| Package | Expression | Classification / action |
| --- | --- | --- |
| `@anthropic-ai/claude-agent-sdk*` | `SEE LICENSE IN LICENSE.md` (Anthropic PBC, all rights reserved) | Proprietary; **excluded from OCX compiled bundles** by patch `0030-exclude-proprietary-claude-sdk.patch` (externalized; optional provider reports upstream "not installed" unless a user installs it separately). Not redistributed by OCX. |
| `@opentui/core-*` | `MIT AND LGPL-2.1-or-later` (plus bundled component notices in the package) | Allowed with notices: package license files are shipped upstream and attributed in `THIRD_PARTY_NOTICES.md`; LGPL-2.1-or-later source availability is via the upstream project (`https://github.com/anomalyco/opentui`). OCX does not modify these binaries. |
| `caniuse-lite` | `CC-BY-4.0` | Allowed with attribution (notice in `THIRD_PARTY_NOTICES.md`). |
| `spdx-exceptions` | `CC-BY-3.0` | Allowed with attribution (notice in `THIRD_PARTY_NOTICES.md`). |

`bun run license:audit` classifies those expressions accordingly; the release
SBOM (`sbom.cdx.json`) carries the dependency inventory. Optional voice/model
assets remain governed by the optional-asset policy.

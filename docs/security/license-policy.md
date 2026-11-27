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

Current local inventory: 18 top-level linked packages audited, all allowed. The
upstream lockfile contains a larger transitive graph; a full registry/license
scan still needs a clean install and network access.

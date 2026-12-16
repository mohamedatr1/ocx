> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Dependency intelligence report

Date: 2026-11-28

## Current implementation

`overlay/packages/ocx/src/security/dependency-policy.ts`:

- resolves installed packages from root/upstream/overlay `node_modules`;
- marks runtime/dev-only/not-reached from entry manifests and transitive
  `dependencies`/`optionalDependencies`;
- scans source imports for `source-import` evidence;
- classifies SPDX-style license expressions as allowed/review/denied/missing;
- never treats unknown or `SEE LICENSE` as allowed;
- reports only runtime review/denied/missing as policy failures.

Report: `reports/dependency-policy.json`; command: `bun run dependency:policy`.

## Current evidence

- 18 installed packages
- 2 runtime, 5 dev-only, 11 not-reached
- 0 review/denied/missing licenses
- source references: `@opencode/client`, `@opencode/plugin`

## Classification limits

- `not-reached` is not “unused.”
- `source-import` demonstrates a static lexical import, not runtime execution.
- No bundled-artifact import graph or bundler metafile analysis.
- No confirmed exploitability mapping from OSV findings.
- Lockfile/provenance and SBOM are package metadata, not independent audit.

## Next action

Produce a build metafile/artifact inventory per target and map it to package
versions before using “bundled” or “confirmed reachable” labels.

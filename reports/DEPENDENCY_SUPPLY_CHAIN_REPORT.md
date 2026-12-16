> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Dependency supply-chain report

Date: 2026-11-28

## Implemented

`overlay/packages/ocx/src/security/dependency-policy.ts` now:

- scans installed packages from project/upstream/overlay `node_modules`;
- derives runtime vs dev-only reachability from actual entry manifests and
  transitive `dependencies`/`optionalDependencies`;
- labels all other installed packages `not-reached`, not “unused”;
- scans OCX source imports for source-level evidence and distinguishes
  `source-import` from manifest-only reachability;
- normalizes simple SPDX expressions, including `OR`/`AND`;
- classifies licenses as `allowed`, `review`, `denied`, or `missing`;
- never treats `UNKNOWN`/`SEE LICENSE` as allowed;
- reports runtime-policy failures via `policyFailures`.

`bun run dependency:policy` writes `reports/dependency-policy.json`.

## Current result

```json
{
  "allowed": 18,
  "review": 0,
  "denied": 0,
  "missing": 0,
  "runtime": 2,
  "dev-only": 5,
  "not-reached": 11
}
```

The count is from installed packages visible to this checkout, not the entire
upstream monorepo graph. Source imports found in this checkout: `@opencode/client`
and `@opencode/plugin`. Reachability is a conservative manifest/source
approximation, not proof of runtime use or exploitability.

## Tests

`dependency-policy.test.ts`: **3 pass**

- SPDX `OR`/`AND`, unknown and `SEE LICENSE` handling;
- runtime/transitive/dev-only/not-reached graph;
- runtime-only policy failure selection.

## Limits

- No full recursive nested `node_modules` graph or package-manager resolution.
- No import-level runtime reachability/evidence from the bundled artifact.
- OSV scanning remains vulnerability-focused; a confirmed-exploitable label is
  never assigned by this module.
- SBOM generation exists in the packaging path; it is not a complete license
  attestation.
- No independent license/security review.

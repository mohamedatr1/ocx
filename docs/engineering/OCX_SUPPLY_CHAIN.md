# OCX Supply-Chain Proof — Phase 10

Date: 2026-11-30  
Status: **PARTIAL**; per-artifact bundled graphs and SBOM links exist, but
legal review of unknown licenses and vulnerability exploitability remain open.

## Artifact-specific graph

The build now emits `build-metafile.json` beside each artifact (patch 0024).
`scripts/supply-chain.ts` reads those metafiles and writes:

- `artifacts/bundled-graph.json`
- `reports/dependency-graph.json`
- SBOM dependency links from each artifact component to bundled package purls.

Current artifacts contain **316–317 bundled packages** each; **64** have source
import evidence. The graph records stages:

`declared → resolved → imported → bundled → runtime: unverified`.

Runtime invocation is deliberately not inferred from bundle presence. “Installed
= reachable” and “vulnerable = exploitable” are not claimed.

## License policy

The dependency policy classifies packages as allowed/review/denied/missing. The
bundled graph currently reports four missing-license packages and no explicit
review category for them:

| Package | License |
| --- | --- |
| `@anthropic-ai/claude-agent-sdk` | `SEE LICENSE IN README.md` |
| `@opentui/core-win32-x64` (and other platform binaries) | `MIT AND LGPL-2.1-or-later` |
| `caniuse-lite` | `CC-BY-4.0` |
| `spdx-exceptions` | `CC-BY-3.0` |

These are **explicit unknowns/review items**, not silently approved. Legal review
or a replacement decision is required before a production release claim.

`reports/dependency-policy.json` records the full installed graph; the policy
report is separate from the artifact bundle graph.

## Reproduce

```text
bun run build --all
bun run package
```

`scripts/package.ts` runs `scripts/supply-chain.ts` after packaging. The SBOM
contains artifact components with hashes and dependency links to bundled purls.

## Limits

- Package versions come from installed manifests; multiple versions of a package
  are collapsed by name in the graph.
- Metafile inputs are bundler inputs, not proof of runtime invocation.
- Unknown/missing licenses require owner/legal review.
- OSV findings are vulnerability candidates, not exploitability proof.
- No independent supply-chain review.

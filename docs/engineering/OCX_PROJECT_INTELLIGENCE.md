# OCX Project Intelligence — Phase 4

Date: 2026-11-30  
Status: **PARTIAL**.

## Project map

`index/detectors.ts` provides an extensible detector table over indexed paths and
bounded root manifests:

- frameworks from `package.json` dependencies (Next, React, Solid, Vue, Svelte,
  Angular, Express, Fastify, Hono, Koa, Nest, Electron);
- build tools from package scripts/locks and Cargo/Go/Python manifests;
- top-level boundaries from indexed paths;
- API surfaces from `api/`, `routes/`, `controllers/`;
- schema/migration, OpenAPI/Swagger, GraphQL/proto files;
- deploy files (Docker, Compose, CI workflows, Fly, Vercel, Netlify, k8s,
  Helm, Terraform, Serverless).

`projectDna` exposes those fields with explicit heuristic limitations.

## Incremental correctness

- Existing coverage: add/delete, changed imports/symbols/references, stale symbol
  FTS removal, truncated enumeration guard.
- Added: rename of a file updates the symbol path and removes the old symbol FTS
  row.
- Private roots, ignored/sensitive files, binary detection and large-file caps
  remain enforced.

## Scale fixtures

`scripts/index-scale.ts` creates synthetic TS files and runs a full index.

| Files | Total | Enumerate | Read | Parse | Transaction | Peak RSS | Truncated |
|---:|---:|---:|---:|---:|---:|---:|---|
| 1,000 | 1.0 s | 0.69 s | 0.21 s | 0.09 s | 0.09 s | 99.9 MB | no |
| 10,000 | 7.5 s | 5.19 s | 1.58 s | 0.46 s | 0.77 s | 116.5 MB | no |
| 50,000 | 37.8 s | 26.07 s | 7.82 s | 2.01 s | 3.94 s | 220.8 MB | no |

These are single synthetic runs on the current host, not p50/p95 measurements
and not representative of import/reference-heavy repositories.

## Context budgeting

`context/pack.ts` now supports typed mandatory items:

- `requirement`, `security`, `test`, `defect`, `decision`, `index`, `memory`;
- mandatory items are ranked ahead of optional items;
- mandatory items are never silently dropped: `mandatoryOmitted` and
  `complete:false` are returned;
- cache keys bind budget, item IDs/sources/text;
- memory context labels provenance and verification state.

Residual: no model-outcome evaluation of retrieval sufficiency or token
efficiency yet.

## Memory

- provenance (`source`, files, commit, verification) is stored;
- expired memories are excluded from search (new regression test);
- stale-memory detection, revalidation, proposal compare/expiry and cleanup
  remain available;
- memory retrieval is labeled as memory, not repository authority.

## Verification

`bun test --cwd upstream/packages/ocx` covers project map, rename,
mandatory context and memory expiry alongside existing scale/large-file tests.

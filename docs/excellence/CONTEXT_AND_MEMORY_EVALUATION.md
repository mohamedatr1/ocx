# Context and Memory Evaluation

Status: **PARTIALLY VERIFIED**  
Source: `8574b95`; upstream v2.4.3. No new real-repository retrieval corpus was created in this pass.

## Project understanding

Implemented:

- repository/workspace detection and project-map detectors;
- SQLite FTS project index;
- symbols, imports, references, impact and `explain`;
- AST-backed JS/TS call edges and persisted test links;
- ignore handling and private-root exclusion;
- incremental update, rename/delete handling and cancellation;
- bounded indexing limits.

Existing evidence:

- Index tests cover ignore rules, symbols, activation, DNA, store and incremental behavior.
- Synthetic-scale benchmarks: 1k/10k/50k files (historical, synthetic).
- Context baseline report records 9/10 required-file retention in its fixture.

Not verified:

- Real-repository retrieval recall/precision/top-k on known-relevant-file tasks.
- Token efficiency per completed engineering task.
- Retrieval quality across bug fixes, refactors, API/database changes and security investigations.
- Real 8.8k-file repository benchmark in this pass.

## Memory

Implemented:

- project-scoped memory databases;
- provenance, expiry, proposal/approval flow, compare;
- secret rejection and export/import v2;
- observation proposals from workflow outcomes.

Gaps:

- Semantic cross-project contamination tests are incomplete.
- Staleness/contradiction detection is not a complete authority model.
- No measured evidence that memory improves correctness rather than only increasing context.

## Required next measurements

1. Pinned small/medium/large repositories with known relevant files.
2. Recall@k, precision@k, irrelevant-context ratio and retrieval latency.
3. Token input/output per completed task, with and without memory.
4. Stale-memory and cross-project isolation adversarial tests.

No quality claim is made from index size or symbol count.

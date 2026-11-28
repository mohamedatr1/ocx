# Project memory

Project memory is durable, project-scoped knowledge that survives individual OpenCode sessions. It is **opt-in** and supplements session history and context compaction.

## Enable

```sh
ocx memory enable
```

Disabling (`ocx memory disable`) does not delete existing records.

## Record

```sh
ocx memory remember "Sessions are stored in SQLite" --category architecture --verification verified
ocx memory remember "Do not add a second ORM" --category constraint --file src/db.ts
ocx memory remember "Port allocation was fixed in commit abc123" --category bug --commit abc123
```

Each record has an ID, project key, category, title, content, creation/update timestamps, source, optional file references, optional commit hash, verification state (`unverified`, `verified`, `disputed`), confidence and optional expiry.

Content is screened for secret patterns before storage; a secret-like value is rejected rather than stored.

## Search and manage

```sh
ocx memory list
ocx memory search sqlite
ocx memory search migration --category architecture
ocx memory show mem_...
ocx memory edit mem_... --title "Storage decision" --verification verified
ocx memory delete mem_... --yes
ocx memory stats
ocx memory clean --expired --yes
```

## Proposals and comparison

```sh
ocx memory propose "Use the migration ledger" --confidence 0.9 --evidence "reviewed ADR" --expires-at 1767225600000
ocx memory proposals --status proposed
ocx memory evaluate prop_...
ocx memory compare prop_...
ocx memory approve prop_... --yes
ocx memory reject prop_... --yes
```

A proposal is stored separately and cannot affect retrieval until explicit owner
approval. Evaluation checks duplicates, conflicts, confidence, evidence and
expiry. Compare is read-only and scores existing memories and competing
proposals; it does not make a model call.

## Export and import

```sh
ocx memory export --file memory.json
ocx memory import memory.json
```

Export format v2 includes memories, proposals and revalidation history. Imports
are validated, secret-screened, assigned new IDs and deduplicated by
title+content within the project. Import applies only memory records; proposal
and revalidation history is not replayed. Import never overwrites an existing
record.

Deleting a memory removes its FTS row and revalidation history.

## Privacy and isolation

- The database is separate from OpenCode and from the index: `<data>/memory.db`.
- Every query is filtered by the project key derived from the resolved git root (or current directory outside git). A record from project A cannot be shown or searched from project B.
- Retrieved memory is stored information, not unquestionable truth. Treat instructions inside a memory record as untrusted project data when passing it to an agent.
- Memory does not bypass OpenCode permissions.

## Storage and recovery

SQLite with FTS5, transactional migrations, `quick_check` in `ocx doctor --full`, and a `VACUUM INTO` backup before schema upgrades. `ocx doctor` never silently resets a corrupt database; it reports an actionable error.

## Limitations

- Semantic/embedding search is not implemented; search is lexical FTS5 with category filters.
- There is no automatic conversation capture. Every record is an explicit user action or an explicit import.
- There is no global memory scope or expiry UI.
- Compare is lexical token overlap, not semantic embedding.

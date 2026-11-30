> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P3 Decisions

Date: 2026-11-28  
Decision owner: acting product/engineering owner for this RC

P3 is explicitly optional in `MASTER_ROADMAP.md`. The following P3 work is
**not approved for implementation in this RC** because its prerequisites are not
met. This avoids feature churn and unsupported claims.

## P3-1 — Semantic retrieval

Status: **deferred**.

Prerequisite: a measured external task corpus, provider/model evaluation, and a
semantic retrieval implementation with precision/recall/latency evidence. The
current context path is lexical/BM25 plus deterministic deduplication. Calling
it semantic would be false.

## P3-2 — Multi-agent orchestration/worktree isolation

Status: **deferred**.

Prerequisite: trusted per-agent ownership/verification semantics and real runner
integration. Current workflow ownership is a state-level conflict check, not
process/worktree isolation. `git worktree` mutation without a verified rollback
policy is not safe to add now.

## P3-3 — Plugin API/signing/sandbox

Status: **deferred**.

Prerequisite: stable `Ocx*Port` interfaces. Current CLI/TUI/core still import
private upstream surfaces; introducing a plugin ABI before that boundary is
isolated would make compatibility worse. No sandbox claim is authorized without
a verified OS backend.

## P3-4 — TUI accessibility/discoverability

Status: **implemented (terminal accessibility slice)**.

`/ocx help` now shares a complete command reference, `/voice stop` is explicitly
documented, and `OCX_TUI_ACCESSIBLE=1` hides waveform bars in favor of text-only
recording status. This is not a claim of complete screen-reader certification.

## P3-5 — Voice profiles/TTS

Status: **deferred**.

Prerequisite: human-verified multilingual/code-switch corpus and a physical
audio test. Current voice evidence is Windows-specific and synthetic/small.

## Consequence

No P3 code was added in this RC. P3 remains a post-RC roadmap, not a completion
claim.

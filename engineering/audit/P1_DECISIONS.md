> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P1 Owner Decisions

Date: 2026-11-28  
Decision owner: acting product/engineering owner for this RC  
P1 code state: `597a1a11fe`; current docs state may be later.

These decisions intentionally do **not** check boxes that are not justified by
evidence. They close the P1 planning questions and state what is accepted for
the release candidate, what is deferred, and what is blocked.

## Decisions

### D1 — P1-1 context: accept estimated tokens

The production context path keeps conservative provider character/token
estimates, deterministic packing/deduplication and explicit uncertainty. Exact
provider tokenizers and model-answer quality are deferred to a separate
evaluation milestone. We do not claim exact token accounting.

### D2 — P1-2 verification: accept heuristic impact

Impact remains conservative and explicit: direct importers are confirmed;
references, related tests and configs are inferred. Changed files without an
applicable check must remain `not-verified`; they must not be reported as
verified. External-repository coverage is deferred.

### D3 — P1-3 external corpus: use pinned local repositories first

We authorize no third-party cloning or external network test corpus in this
slice. The pinned upstream checkout and generated multi-language fixtures are
the initial corpus. A real external corpus and destructive fault harness are
required before a production-readiness claim.

### D4 — P1-4 remote commands: explicit scope is the host approval

Commands are disabled by default and require the explicit `commands` scope
(`command.execute`). The host policy change plus re-pairing is the approval
boundary. Per-command interactive approval and physical Android validation are
deferred; the residual risk is documented. The Android APK was not rebuilt in
this historical slice; Phase 15 later rebuilt the release APK/AAB.

### D5 — P1-5 adapter isolation: defer the package migration

Moving all upstream imports into `ocx-compat-opencode` is an XL architectural
migration. It is not safe to combine with the current RC fixes. The existing
`@opencode/ocx` import gate remains; CLI/TUI/core adapters remain explicitly
coupled. This is accepted for the RC and required before a long-term
independence claim.

### D6 — P1-6 indexing: bounded safety, not a worker rewrite

The release keeps the bounded read stage, `maxBuildBytes` fail-safe, abort test,
non-Git watch and incremental watch. A worker/streaming indexer is deferred; the
8,783-file cold time/RSS target remains unmet. No claim of large-repo
performance completion is made.

### D7 — P1-7 recovery: accept current failure evidence

Failed migrations now close the SQLite handle, preserve the previous schema and
leave a backup. Release identity verification is streamed and signed. Full
power-loss/activation fault injection is deferred to controlled hardware/CI.

### D8 — P1-8 benchmark hygiene: closed

Benchmark-only index projects were removed with the explicit pruning script;
benchmark execution uses a temporary `OCX_HOME`. This item is closed.

## Release consequence

The RC still must not be described as fully P1-complete or production-ready.
The accepted limitations above are explicit. The next gate is P2 architecture
and external validation, not more feature code.

## Verification

- OCX 189 tests, core context 3, CLI/remote 21, TUI 3, Android 24.
- `bun run acceptance`: PASS, 9 stages.
- `bun run check`: PASS.
- `bun run verify:release`: PASS.
- Six-target release from `597a1a11fe`; host SHA-256
  `1cfb585f63a8393aa620ded695d3d176a263b2e36f3c0304aeadb81aa54bb560`.

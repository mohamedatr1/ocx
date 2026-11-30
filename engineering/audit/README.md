> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# OCX Engineering Audit

Read-only audit and roadmap for OCX `1.0.0-rc.1`, pinned upstream OpenCode
`2.4.1`.

- Audit date: 2026-11-28
- Audit HEAD: `913ae1706355bacfa961a489dfec95bedd5325b7`
- Current release source: `7cbbd386dd`; progress notes P2–P8 supersede audit-time counts
- Upstream commit: `6f0514052a3c859894ad01bb14cc14dda1e44b96`
- Scope: repository discovery, architecture, upstream coupling, index/context/
  memory, verification, security, performance, CLI/DX, agent interop, voice/
  remote, reliability, testing, release.
- Production code was not modified. Audit artifacts are under this directory.

## Read in this order

1. [`EXECUTIVE_SUMMARY.md`](EXECUTIVE_SUMMARY.md) — verdict and top actions.
2. [`REPOSITORY_INVENTORY.md`](REPOSITORY_INVENTORY.md) — components and maturity.
3. [`ARCHITECTURE_AUDIT.md`](ARCHITECTURE_AUDIT.md) and
   [`UPSTREAM_AND_INDEPENDENCE_AUDIT.md`](UPSTREAM_AND_INDEPENDENCE_AUDIT.md).
4. [`INDEXING_CONTEXT_MEMORY_AUDIT.md`](INDEXING_CONTEXT_MEMORY_AUDIT.md) and
   [`VERIFICATION_AUDIT.md`](VERIFICATION_AUDIT.md).
5. [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) and
   [`THREAT_MODEL.md`](THREAT_MODEL.md).
6. [`PERFORMANCE_AUDIT.md`](PERFORMANCE_AUDIT.md),
   [`RELIABILITY_AUDIT.md`](RELIABILITY_AUDIT.md),
   [`TESTING_AND_COMPATIBILITY_AUDIT.md`](TESTING_AND_COMPATIBILITY_AUDIT.md).
7. [`CLI_AND_DEVELOPER_EXPERIENCE_AUDIT.md`](CLI_AND_DEVELOPER_EXPERIENCE_AUDIT.md),
   [`AGENT_INTEROPERABILITY_AUDIT.md`](AGENT_INTEROPERABILITY_AUDIT.md),
   [`VOICE_AND_REMOTE_AUDIT.md`](VOICE_AND_REMOTE_AUDIT.md).
8. [`RELEASE_AND_DISTRIBUTION_AUDIT.md`](RELEASE_AND_DISTRIBUTION_AUDIT.md) and
   [`TEST_BASELINE.md`](TEST_BASELINE.md).
9. [`P0_REMEDIATION.md`](P0_REMEDIATION.md) and
   [`P1_REMEDIATION.md`](P1_REMEDIATION.md) and
   [`P1_DECISIONS.md`](P1_DECISIONS.md) and
   [`P2_PROGRESS.md`](P2_PROGRESS.md) and
   [`P3_PROGRESS.md`](P3_PROGRESS.md) and
   [`P4_PROGRESS.md`](P4_PROGRESS.md) and
   [`P5_PROGRESS.md`](P5_PROGRESS.md) and
   [`P6_PROGRESS.md`](P6_PROGRESS.md) and
   [`P7_PROGRESS.md`](P7_PROGRESS.md) and
   [`P8_PROGRESS.md`](P8_PROGRESS.md) — fix evidence, decisions and phase progress.
10. [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md),
   [`MILESTONE_ACCEPTANCE_CRITERIA.md`](MILESTONE_ACCEPTANCE_CRITERIA.md),
   [`RISK_REGISTER.md`](RISK_REGISTER.md), [`OPEN_QUESTIONS.md`](OPEN_QUESTIONS.md).
11. [`DOCUMENTATION_AND_STANDARDS.md`](DOCUMENTATION_AND_STANDARDS.md).

## Evidence classes

- **Verified:** direct source/command/test evidence in this audit or committed
  baseline reports.
- **Likely:** code path exists but no end-to-end/hosted proof.
- **Not Tested:** no valid test in this environment.
- **Blocked:** requires external hardware, reviewers, signing ownership or vendor credentials; hosted CI is green.

## Commands executed

`bun run check`; `bun run acceptance`; OCX unit suite; selected CLI/remote/TUI
tests; Android clean release + unit suite (24 tests); `doctor --full`;
`security secrets`; license audit; index benchmark/context baseline. Exact
results and limits are in [`TEST_BASELINE.md`](TEST_BASELINE.md).

## Environment limitations

- Windows 11 x64, ~7 GiB RAM, loaded workstation; measurements are not isolated
  universal baselines.
- No physical Android device; emulator not usable in this session.
- Hosted CI is green (native macOS/Linux/ARM runners included); no external
  security/speech reviewer or public trust channel.
- Parallel Bun suites caused a runner segfault; sequential results are used.

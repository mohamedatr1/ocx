> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Open Questions

Owner decisions required before implementation. Defaults are conservative and
should be confirmed explicitly.

1. **Remote command policy:** remove remote command execution entirely, or add a
   separate capability plus per-invocation host approval? Default recommend:
   separate capability, default deny.
2. **Remote host filesystem:** is `filesystem=host` an official product mode or
   an expert-only escape hatch? Default recommend: expert-only, per-root
   allowlist.
3. **Native mode:** is `ocx native` supported and tested, or only an escape
   hatch? Default recommend: supported escape hatch with contract tests; remove
   from marketing until tested.
4. **Verification evidence:** should every completion require executed evidence,
   or is manually asserted review allowed for non-code tasks? Default recommend:
   executed for code; manual only explicitly labeled unverified.
5. **Context quality bar:** what task-level benchmark and provider tokenizer
   accuracy block release? No current target exists.
6. **Large-repo budget:** target cold time/RSS for 10k/50k/200k files and
   representative monorepos.
7. **Platform scope:** which platforms receive local voice, remote, installers
   and native execution in the next release?
8. **Android physical gate:** which devices/OS versions/cellular conditions are
   required before a production claim?
9. **Agent interoperability:** which second agent is the first supported adapter,
   and is its official API stable enough?
10. **Release trust:** who owns the signing key and public verification channel?
    Until answered, keep the project-local key labeled as non-independent.
11. **Data retention:** default retention for index, memory, audit, voice
    recordings and workflow artifacts; deletion/export semantics.
12. **Benchmark corpus:** can external repositories be vendored/pinned with
    licenses, or must CI fetch them with network access?

## Evidence quality decisions

- May a synthetic fixture satisfy a release gate? Recommend no for external
  compatibility/performance claims.
- Is a static scanner finding a blocker without reachability? Recommend block
  criticals; triage high/medium with a documented owner.
- What is the accepted evidence age before it is stale? Recommend bind to tree
  digest, not time alone.

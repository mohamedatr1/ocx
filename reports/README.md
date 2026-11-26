# Reports

`FINAL_REPORT.md` is the definitive end-of-session report: deliverables, measured voice results, prompt-completion evidence, verification results, artifacts, remaining gaps and the honest release verdict.

`production-completion-report.md` is the milestone and readiness report. It separates implemented, tested, partially tested, not tested, blocked and intentionally unsupported work.

`session-final-report.md` is the end-to-end 0.1.0 engineering record. It covers the standalone repository, the TUI voice work, the live meter and stop button, the hardening checks and the remaining release blockers.

`standalone-validation.md` records the pinned upstream, the apply/build/package steps, the signed artifact identities, the prompt-completion host rebuild and the host checks for the standalone overlay build. The base six-target release files predate prompt completion and must be regenerated before publication.

The other reports are retained as development-fork evidence and audit history from before the overlay split. Some still refer to the development checkout and its commit ids. They are not a claim about a fresh standalone build. Where a current fact is needed, use `session-final-report.md` and `standalone-validation.md`.

No report is a guarantee of absence of defects. Known limitations and unverified platforms are listed in the current reports, `docs/compatibility.md` and the individual audit files.

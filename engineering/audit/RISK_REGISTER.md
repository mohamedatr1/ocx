> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Risk Register

| ID | Risk | Severity | Likelihood | Evidence | Mitigation | Owner decision |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | Remote command template executes host shell | Critical/High | Medium (requires paired chat device + malicious command) | `overlay/packages/cli/src/remote/server.ts`; default `chat`; docs contradiction | Separate capability, default deny, host approval, negative tests | P0 approve |
| R-02 | Release artifact does not match audited source | High | Confirmed | binary `dev-usage`/`0052...`; manifest `2d5d376`/`e75b...` | Clean rebuild, regenerate metadata, hash/commit gate | P0 |
| R-03 | “Done” workflow accepts asserted evidence | High | Confirmed | `workflow done --evidence/--exit-code` defaults 0 | Bind/execute evidence; tree digest | P0 |
| R-04 | Cold index OOM/resource exhaustion | High | Medium | 444 s/1.2 GiB real run | Batch/stream, cap, cancellation, benchmark gate | P0 |
| R-05 | Upstream patch/handler drift breaks OCX | High | Medium | 19 patches, private Runtime/Spec | Adapter package, contract fixtures, pinned sync | P1 |
| R-06 | Documentation overclaims security/capability | High | Confirmed | remote listener/shell contradictions | Reconcile docs, docs test | P0 |
| R-07 | Egress redaction misses binary/multipart/body-signed secrets | Medium | Medium | `ocx-egress.ts` branches | Fail-closed policy/tests | P1 |
| R-08 | Host filesystem exposure too broad | Medium | Medium | `filesystem=host`, arbitrary folder sessions | Root allowlist/audit/consent | P1 |
| R-09 | Stale context/cache gives wrong evidence | Medium | Medium | DB mtime cache, estimates | Versioned cache/content key, tests | P1 |
| R-10 | No crash/power-loss recovery evidence | Medium | Medium | no fault injection | Fault-injection suite, backup/restore | P1 |
| R-11 | Android physical/accessibility failure | Medium | High (unverified) | no device, 24 JVM tests only | Physical matrix, semantics/font/landscape tests | P1/P2 |
| R-12 | External agent integration not real | Medium | Confirmed | no adapters | Adapter contract + one spike | P2 |
| R-13 | Release trust key is project-local | Medium | Confirmed | release docs | Independent key/review; keep RC status | P2/external |
| R-14 | Benchmark contamination in default DB | Low/Medium | Confirmed | `index status` temp projects | Temp OCX_HOME/cleanup gate | P1 quick |
| R-15 | Test runner instability under parallel load | Low | Medium | Bun segfault when 3 suites concurrent | Serialize/CI memory budget | P1 quick |
| R-16 | Native mode behavior untested | Medium | Medium | guards/patches | Native matrix; document unsupported if needed | P1 |
| R-17 | Dependency findings unrerun on current lockfile | Medium | Unknown | prior 59 findings, 0 critical | Hosted OSV + reachability triage | P1/external |
| R-18 | Human voice accuracy/privacy claim unsupported | Medium | Confirmed | no human corpus | Corpus + review; label current limits | P2/external |

Severity uses Critical/High/Medium/Low. “Confirmed” means observed in repository
or command output; “Medium” likelihood is judgment, not measured.

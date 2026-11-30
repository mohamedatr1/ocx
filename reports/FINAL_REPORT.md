# OCX Final Report — Phases 0–15

Date: 2026-11-30  
Candidate: OCX `1.0.0-rc.1` / OpenCode `2.4.1`  
Upstream pin: `6f0514052a3c859894ad01bb14cc14dda1e44b96`  
Artifact build: `251b3d9a40`  
Exact acceptance HEAD: `251b3d9a402b28a8de57f149b0977e085b65dfad`  
Host binary SHA-256: `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68`

## Verdict

**NOT PRODUCTION READY — INTERNAL VALIDATION ONLY.**

The local source is clean-tested, the six local artifacts are identity-verified
and signed with the project-local key, and OCX now has its own runtime
namespace. Hosted CI is green for the preceding feature build (run `46527195985`, 9/9 jobs
at `4b9aaacf19`), and the hosted release workflow built all six targets and
passed verify (`46520462724`). Both predate the OpenCode profile-import feature. A new hosted
run for `251b3d9a40` failed at runner startup (no job steps executed); local
270-test acceptance and builds pass. Its assembly/signing job remains blocked by the absent
repository signing secret. Independent review, physical Android/cellular, human
multilingual voice, public key ownership/revocation and a real production agent
remain externally blocked.

No phase is promoted to production readiness by this report. Phase 15 is
defined in `docs/engineering/OCX_PHASE_15_PLAN.md`; its closure register and
production acceptance leave high-severity blockers open.

## Current verification

| Check | Result |
| --- | --- |
| OCX tests | **270 pass / 0 fail**, 1,792 assertions |
| Exact acceptance | PASS at clean `251b3d9a40`; Android skipped locally, hosted Android companion PASS |
| Static/patch gate | PASS; 27 patches owned; identity checks pass |
| Release identity | six artifacts verified; build `251b3d9a40` |
| Hosted CI | run `46527195985`: 9/9 jobs at `4b9aaacf19` (pre-profile-import); feature rerun failed at runner startup |
| Hosted release build jobs | run `46520462724`: all six targets + verify PASS; assembly/signing job failed only on missing signing secret |
| Local signing | project-local Ed25519 `SHA256SUMS.sig` verified; not independent |
| Host SHA-256 | `1dbce860466c537763f25e6aa1ffa3e5866b22c4cd9ece6bf382a4e8dc888b68` |
| SBOM / bundled graph | six artifacts; 316–317 packages each; SBOM links present |
| External validation | **BLOCKED** |

## Runtime separation (OCX vs OpenCode)

OCX uses separate engine roots and a separate service identity:

- data/sessions: `$XDG_DATA_HOME/ocx`;
- config: `$XDG_CONFIG_HOME/ocx`;
- state/service: `service-ocx.json`;
- distinct service port;
- client identity `ocx`;
- compiled entrypoint sets `OCX_ISOLATED=1`.

Verified smoke: `ocx service start` with temporary `OCX_HOME` produced
`service-ocx.json`, port `31804`, and `.local/share/ocx/opencode.db`;
`ocx service stop` stopped only OCX. Old pre-isolation sessions stay in the
OpenCode root and are not migrated or deleted.

Details: `docs/OCX_ISOLATION.md`.

## Phases 0–14

| Phase | Status | Main result |
| --- | --- | --- |
| 0 | DONE | Baseline architecture, audit IDs, reproducible benchmarks, patch inventory |
| 1 | PARTIAL | Dependency task graph, evidence, stable failures, completion gate |
| 2 | PARTIAL | Retries/classification, timeouts, process-tree cleanup, idempotency, recovery, ownership, destructive approval |
| 3 | PARTIAL | Final-boundary authorization, injection fixtures, path/network guards, redaction, remote revocation |
| 4 | PARTIAL | Project map detectors, rename correctness, scale fixtures, mandatory context, memory expiry |
| 5 | PARTIAL | Six verification states, tree-bound/stale evidence, partial-failure rejection, review aid |
| 6 | PARTIAL | Implementation gate for placeholders/fake success, TUI width/line-end tests |
| 7 | PARTIAL | Provider error normalization, SSE dedupe/order/reconnect, model capability requirements |
| 8 | PARTIAL | Measured 1k/10k/50k budgets, p50/p95, startup/incremental/query/RSS |
| 9 | PARTIAL | Activation lock, concurrent rejection, stale lock, ENOSPC fault, SIGKILL phases |
| 10 | PARTIAL | Artifact metafiles, bundled graph, SBOM links, explicit license unknowns |
| 11 | PARTIAL | Six-target provenance, manifest/checksums; local project-key signature; hosted six-target build PASS; Android APK/AAB rebuilt and v2-verified |
| 12 | PARTIAL | Synthetic voice/TUI evidence; human multilingual corpus blocked |
| 13 | BLOCKED | Machine gate refuses release without external inputs |
| 14 | INTERNAL VALIDATION READY | Reconciliation, exact acceptance, final release decision |
| 15 | NOT PRODUCTION READY | Closure register, pinned egress, isolation, production acceptance; OS sandbox/external gates open |

Canonical index: `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`; Phase 15: `docs/engineering/OCX_FINAL_PRODUCTION_REPORT.md`, `OCX_PRODUCTION_CLOSURE_REGISTER.md`, `OCX_PRODUCTION_ACCEPTANCE.md`.

## Phase 8 performance evidence

Repeated synthetic runs on this host:

| Files | Build p50 | Build p95 | Peak RSS | Incremental p95 |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 718 ms | 917 ms | 101.1 MB | 90 ms |
| 10,000 | 6.86 s | 8.33 s | 127.2 MB | 141 ms |
| 50,000 | 33.9 s | 40.0 s | 263.2 MB | 344 ms |

These are synthetic fixtures with one symbol per file, not the real 8.8k-file
repository, and are not a universal speed claim. Details:
`docs/engineering/OCX_PERFORMANCE_EVIDENCE.md`.

## Supply chain

- `artifacts/bundled-graph.json`: 316–317 bundled packages per artifact, 64 with
  source-import evidence.
- `artifacts/sbom.cdx.json`: artifact components and six dependency links.
- Unknown/review licenses: `@anthropic-ai/claude-agent-sdk` (`SEE LICENSE`),
  `@opentui/core-*` binaries (LGPL expression), `caniuse-lite` (CC-BY-4.0),
  `spdx-exceptions` (CC-BY-3.0). None is silently approved.
- Runtime invocation is not inferred from bundling.

## Phase 15 closure

- Added `network-pinned.ts`: default `safeFetch` connects to the validated
  address via custom HTTP(S) lookup while preserving Host/SNI.
- Added OpenCode profile-import and credential-merge tests; suite is now 270
  tests / 1,792 assertions.
- Rebuilt six artifacts from `251b3d9a40`; local build is signed with the project-local key (`SHA256SUMS.sig` verified).
- Created closure register, production acceptance, security acceptance,
  cross-platform matrix, final benchmarks, release readiness and owner
  validation guide.
- Hosted CI passed for the preceding feature build: run `46527195985`, 9/9 jobs
  at `4b9aaacf19`; feature rerun failed at runner startup (no steps).
- Hosted release run `46520462724`: six target builds and verify passed; assembly/signing job failed only because `OCX_RELEASE_SIGNING_KEY` is absent.
- Production verdict remains blocked by OS sandbox/TOCTOU/taint, independent
  review, Android/human/signing/vendor/license gates.

## External blockers

`reports/external-validation.json` is **blocked**:

- physical Android device + cellular SIM;
- human English/French/Algerian-Arabic/code-switch corpus with consent and
  independent scoring;
- independent security, accessibility and license review;
- public signing-key owner plus rotation/revocation process;
- real external production agent endpoint/credentials.

## Residual local risks

- No OS sandbox or complete prompt-injection taint tracking.
- Direct DNS-to-socket pinning is implemented; proxy-aware pinning is not.
- Windows path TOCTOU/hardlink-origin limits remain; no OS sandbox.
- No independent human verification review; review module is a deterministic aid.
- No real disk-full volume or every-fsync crash test.
- No real-repository transaction/refs optimization; scale fixture is synthetic.
- No production vendor interoperability claim.
- Old sessions from the shared era are not migrated automatically.

## Claims not made

- Not production-ready.
- Not independently signed or independently reviewed.
- Not physically Android/cellular validated.
- Not human-voice validated.
- No OS sandbox.
- No “installed = reachable” or “vulnerable = exploitable” claim.

## Reproduction

```text
bun install --frozen-lockfile
bun run upstream
bun run apply
bun run check
bun run acceptance
# Sequential per-target builds were used on this host (build --all crashed once)
bun run build --target=win32-x64
bun run build --target=win32-arm64
bun run build --target=darwin-x64
bun run build --target=darwin-arm64
bun run build --target=linux-x64
bun run build --target=linux-arm64
bun run package
bun run verify:release
bun scripts/external-validation.ts
```

The release gate must retain `artifacts/acceptance.json`, the six artifact
hashes, provenance, SBOM/bundled graph and external validation status.

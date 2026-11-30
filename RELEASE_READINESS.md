# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current source version:** `1.0.0-rc.1`  
**Status:** `1.0.0-rc.1` published as a pre-release. CI was green on six native
runner targets for the tagged source; the current source has local acceptance
and host build `c146c5bb74` evidence, not a retained hosted run. Six targets were
rebuilt locally from the post-RC source; the public pre-release assets still
predate that rebuild. The tracker is
**64/69 complete with 5 externally blocked gates**; final `1.0.0` still needs
hosted CI for the final commit, a human-verified natural speech corpus, physical
device/cellular validation, accessibility review, and an independent
security/speech audit plus public trust channel. Phase 0 evolution audit reopened
P0/P1 engineering defects; see
[docs/OCX_EVOLUTION_AUDIT.md](docs/OCX_EVOLUTION_AUDIT.md).

Release: [ocx-v1.0.0-rc.1](https://github.com/mohamedatr1/ocx/releases/tag/ocx-v1.0.0-rc.1)

This document separates local engineering results from the gates that still need
independent evidence. A green local test run is not a production-readiness claim.


## OCX Remote (Android) add-on

The `1.0.0-rc.1` source also contains OCX Remote: a device-bound Android
companion, project-scoped `/v1` protocol, private/Tailscale and explicitly
consented OpenTunnel routes, and a native Compose app.

Remote-specific evidence and gates are separated in
[REMOTE_RELEASE_READINESS.md](REMOTE_RELEASE_READINESS.md). In summary:

- real pinned-server pairing, signed authorization, replay/traversal rejection
  and revocation are tested;
- signed control was validated over the public tunnel through an external egress
  path;
- a physical Android device, cellular handoff, real camera/Keystore lifecycle,
  independent security audit and Play distribution remain open.

Do not treat the remote add-on as production-certified merely because the host
`1.0.0-rc.1` checks pass.

## Completed locally

- Local Arabic transcript repair for common small-model errors, split
  `إنترنت`, `OCX`, punctuation and a spurious conjunction before Latin acronyms.
- Arabic/English code-switching dictionary covering common engineering loanwords,
  with Arabic definite-article removal before Latin replacements.
- Concise bilingual Arabic prompt instead of a Latin-heavy project-path list,
  which was measured to degrade Arabic recognition on the 8-second sample.
- Known Arabic/English/French subtitle and subscribe hallucination rejection.
- Per-segment token-confidence capture from whisper.cpp full JSON; multi-word
  segments below `0.3` confidence are discarded.
- Non-speech token suppression (`-sns`) and speech-aware auto-gain masking.
- Persistent TUI progress panel with stage and elapsed time.
- Optional AI transcript polish with technical-token preservation, refusal and
  translation rejection, timeout, one retry and local fallback.
- Regression coverage for Arabic repair, mixed terms, confidence, prompt shape,
  hallucination phrases and polish validation.
- Durable workflow runner with bounded retries, no-progress stopping, host
  cancellation and explicit `--yes` external-agent approval.
- Memory compare, proposal expiry, export v2 (memories/proposals/revalidations)
  and complete revalidation deletion.
- Method-aware remote capability matrix: `fs.delete` requires the non-default
  `delete` scope; command execution requires `shell.exec`; `files` cannot delete.
- TUI `/ocx activity` timeline, text-only accessible voice status and
  `/ocx doctor` recovery hints.
- Host build `c146c5bb74` (SHA-256 `b61e83f50b0aef23beaeb8cb2e4de09bd33a5e7e031329bce1be22e8fae2b0da`);
  full acceptance on clean code `c146c5bb` passed with 255 OCX tests; Android skipped.
- Full index rebuild improved **81.2 s → 63.6 s** by using a MEMORY journal for
  the derived-index transaction and restoring WAL afterward.
- Generic HTTP/SSE protocol adapter is conformance-tested; no external vendor is
  production-verified.
- Dependency reachability/license policy library and report are implemented;
  source-import evidence is conservative, not a bundled import graph.
- Six targets rebuilt locally from post-RC source; host and release identity verified.
  The public pre-release assets remain the older published build.

## Measured evidence

| Check | Result |
| --- | --- |
| Synthetic 8 s Arabic sample | `مرحباً، هذا اختبار للتعرف على الكلام محلياً. OCX يعمل دون إنترنت.` |
| Confidence of that transcript | `0.72` |
| Local latency, balanced decode | about 4–8 s for 8 s audio on the 4-core/8-thread CPU host |
| AI polish, live TUI endpoint | not reliable: 404, `ECONNRESET`, or provider delay; disabled in the live config |
| Repository checks | separation + repository check pass |
| Signed six-target artifacts | `1.0.0-rc.1` archives and metadata published; checksum signature verified from the downloaded assets |
| Native ARM CI | Linux ARM64, macOS ARM64 and Windows ARM64 host builds and tests pass |
| CI | green on Linux x64/ARM64, Windows x64/ARM64, macOS Intel/ARM64, plus lint/typecheck/separation and security inventory |
| GitHub release | 11 assets, pre-release, tag `ocx-v1.0.0-rc.1` |

## Gates still missing for 1.0.0

1. **Human-verified Arabic and Arabic/English corpus.**
   The current Arabic evidence is one synthetic Piper sample. Mixed-language
   accuracy has unit-tested normalization but no natural code-switched audio
   corpus with human references. This is the largest quality risk.

2. **Clean CI for the final commit.**
   CI was green on the six native runner targets for `2d5d376`, the tagged
   `1.0.0-rc.1` source. A final `1.0.0` version bump still needs its own hosted
   run and retained logs.

3. **Published six-target artifacts for the final source.**
   A local six-target rebuild from `c146c5bb74` is signed and verified. The
   public pre-release assets still predate the post-RC changes; a final `1.0.0`
   tag needs a published rebuild and signature.

4. **Accessibility and Android UX review.**
   No accessibility audit or independent Android UX validation exists.

5. **Physical Android/cellular validation.**
   Emulator pairing/recovery/revocation passed; no physical phone, cellular SIM,
   or poor real-network run exists.

6. **Independent security/speech review and public trust channel.**
   The signing key is project-local; no independent review, public key owner,
   revocation service, or trademark/naming review exists.

Exact blockers and unblock criteria are in
[docs/audit/BLOCKED_GATES.md](docs/audit/BLOCKED_GATES.md).

## Engineering gaps (not external blockers)

- Transaction/FTS remains the largest cold-build cost.
- HTTP/SSE adapter lacks a production external vendor.
- Dependency reachability is manifest/source-derived, not artifact import proof.
- No OS sandbox; capability detection is not isolation.
- An interrupted MEMORY-journal full rebuild may require rebuilding the index.

7. **Native ARM execution.**
   Native host builds and tests now pass on `ubuntu-24.04-arm`, `macos-15` and
   `windows-11-arm` in CI. This gate is closed for the tested commit.

8. **Independent security and license audit.**
   No external human security or license review has been completed. Local
   scanners do not prove the absence of vulnerabilities. The online OSV scan
   currently reports 59 findings (25 high, 29 medium, 5 low, 0 critical); the
   high/medium findings are triaged as unreachable dev/desktop/site-tooling or
   conditional in `reports/vulnerability-findings.md`. CI retains the full
   inventory and blocks on critical findings; an external audit is still
   required before a production claim.

9. **AI polish provider readiness.**
   The TUI's active generation endpoint is not reliable in this environment.
   Shipping AI polish as a production feature requires a supported,
   deterministic provider path and a privacy review for transcript sharing.

10. **Large-project voice/index performance.**
   Full monorepo indexing and long mixed-language recordings are not yet
   benchmarked on the release matrix.

11. **Documented residual hallucination rate.**
   The guard rejects known boilerplate and low-confidence segments, but it does
   not guarantee zero hallucinations. A measured false-positive/false-negative
   rate on natural speech is required before a production claim.

## Honest conclusion

The release engineering is now substantially complete: native ARM host tests
pass, the six-target artifacts are signed and verified, and the CI dependency
policy blocks critical findings while retaining the full inventory. The voice
path is materially better and locally verified.

`1.0.0` production readiness is still blocked by missing natural-language
evidence, an independent human security/license audit, and a reliable AI polish
provider. The `1.0.0-rc.1` release candidate carries those as documented
limitations. Do not promote it to `1.0.0` until the remaining gates are closed.

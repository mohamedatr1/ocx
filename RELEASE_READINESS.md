# OCX 1.0.0 release readiness

**Target:** OCX `1.0.0` production release  
**Current source version:** `0.1.0`  
**Status:** not production-ready. Do not publish this tree as `1.0.0`.

This document separates local engineering results from the gates that still need
independent evidence. A green local test run is not a production-readiness claim.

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

## Measured evidence

| Check | Result |
| --- | --- |
| Synthetic 8 s Arabic sample | `مرحباً، هذا اختبار للتعرف على الكلام محلياً. OCX يعمل دون إنترنت.` |
| Confidence of that transcript | `0.72` |
| Local latency, balanced decode | about 4–8 s for 8 s audio on the 4-core/8-thread CPU host |
| AI polish, live TUI endpoint | not reliable: 404, `ECONNRESET`, or provider delay; disabled in the live config |
| Repository checks | separation + repository check pass |
| Signed six-target artifacts | regenerated from `c6d2406`, checksum signature and manifest verified |
| Native ARM CI | Linux ARM64, macOS ARM64 and Windows ARM64 host builds and tests passed on `1321c64` |
| CI x64/security | pending final run on `538bf5c` |

## Gates still missing for 1.0.0

1. **Human-verified Arabic and Arabic/English corpus.**
   The current Arabic evidence is one synthetic Piper sample. Mixed-language
   accuracy has unit-tested normalization but no natural code-switched audio
   corpus with human references. This is the largest quality risk.

2. **Clean CI for the final commit.**
   The latest voice commits must pass Windows x64, Linux x64 and macOS Intel CI
   with the new tests and build. The previous green CI predates these changes.

3. **Regenerated six-target artifacts.**
   Signed artifacts for the voice code at `c6d2406` are now regenerated and
   verified (`ocx-verify-release --release`: six artifacts, checksum signature
   and manifest). They are still version `0.1.0`; a 1.0.0 claim requires a final
   version bump and a rebuild from the tagged commit.

4. **Native ARM execution.**
   Native host builds and tests now pass on `ubuntu-24.04-arm`, `macos-15` and
   `windows-11-arm` in CI. This gate is closed for the tested commit.

5. **Independent security and license audit.**
   No external human security or license review has been completed. Local
   scanners do not prove the absence of vulnerabilities. The online OSV scan
   currently reports 59 findings (25 high, 29 medium, 5 low, 0 critical); the
   high/medium findings are triaged as unreachable dev/desktop/site-tooling or
   conditional in `reports/vulnerability-findings.md`. CI retains the full
   inventory and blocks on critical findings; an external audit is still
   required before a production claim.

6. **AI polish provider readiness.**
   The TUI's active generation endpoint is not reliable in this environment.
   Shipping AI polish as a production feature requires a supported,
   deterministic provider path and a privacy review for transcript sharing.

7. **Large-project voice/index performance.**
   Full monorepo indexing and long mixed-language recordings are not yet
   benchmarked on the release matrix.

8. **Documented residual hallucination rate.**
   The guard rejects known boilerplate and low-confidence segments, but it does
   not guarantee zero hallucinations. A measured false-positive/false-negative
   rate on natural speech is required before a production claim.

## Honest conclusion

The voice path is materially better and locally verified, but `1.0.0` production
readiness is blocked by missing natural-language evidence, clean CI, regenerated
signed artifacts, native ARM validation and an independent audit. Keep the
version at `0.1.0` until those gates are closed.

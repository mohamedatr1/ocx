# Initial audit

Date: 2026-11-25
Baseline source: commit `e035e1a` (tag `ocx-v0.1.0`)
Host build: `17aef38`, Windows 11 x64, Bun 1.4.4
Upstream: OpenCode `v2.4.1`, commit `6f0514052a3c859894ad01bb14cc14dda1e44b96`

The worktree was already being modified while this audit was consolidated. Baseline figures below come from the tagged source and the pre-change reports; post-change figures are marked separately.

## Repository shape

- `overlay/` owns OCX source copied over the pinned upstream checkout.
- `patches/` contains eight reviewable upstream patches.
- `scripts/` applies the overlay, builds, packages and verifies separation.
- `upstream/` is a generated, ignored checkout and must not be edited.
- `artifacts/` contains built and signed target artifacts.
- `docs/` and `reports/` hold user documentation and evidence.

## Baseline health

| Check | Baseline result |
| --- | --- |
| `bun run check` | pass |
| OCX tests | 81 pass, 25 files |
| CLI contract/TUI tests | 6 pass |
| Targeted TUI plugin/keymap tests | 5 pass |
| `packages/ocx` typecheck | pass |
| `packages/cli` typecheck | pass |
| Upstream CLI suite | 416 pass, 20 skip, 5 fail, 1 error |
| Full TUI suite | 8 environment-sensitive failures |
| Real-project `ocx verify` | 2/2 checks, 81 tests |
| Index benchmark | 71 files/312 ms, 305/5,899 ms, 1,050/41,333 ms |
| Signed artifacts | Ed25519 checksum signature verified |
| Local HTTPS update manifest | signature verified |

The five upstream CLI failures and eight TUI failures are environment-sensitive (askpass, service, PTY, path rendering). They are not waived; they remain a release gate.

## Voice pipeline trace

The baseline pipeline was:

```text
ffmpeg/arecord/parecord
  -> 16 kHz mono PCM16 WAV
  -> toWhisperWav (built-in WAV parser/resampler, ffmpeg fallback)
  -> whisper-cli
  -> -otxt output
  -> text cleanup
  -> optional code-aware suggestions
  -> TUI review dialog
  -> focused-editor insertion
```

Key files:

- `overlay/packages/ocx/src/voice/capture.ts`
- `overlay/packages/ocx/src/voice/wav.ts`
- `overlay/packages/ocx/src/voice/whisper.ts`
- `overlay/packages/ocx/src/voice/models.ts`
- `overlay/packages/ocx/src/voice/codeaware.ts`
- `overlay/packages/cli/src/commands/handlers/ocx/voice.ts`
- `overlay/packages/cli/src/ocx/tui.tsx`

## Defects found

1. **Long recordings were truncated.** `whisper-cli` was invoked with `-otxt -nt`. On a 34-second repeated-speech sample this wrote only the first transcript segment. The SRT/JSON paths produced all five segments. This is a real correctness defect, not an accuracy tuning issue.
2. **No VAD lifecycle.** whisper.cpp supports `--vad` with a Silero ggml model, but OCX had no model manifest, download, integrity check or configuration.
3. **VAD was not latency-safe.** Applying VAD to every short recording adds significant CPU work. A 7-second sample went from roughly 3 seconds to roughly 10 seconds with the base model.
4. **Explicit model selection could be ignored.** `resolveModel` checked the configured `modelPath` before the requested model id, so `ocx voice benchmark --model base` could silently use `small`.
5. **No audio preprocessing.** There was no DC-offset removal, gain normalisation, clipping reporting or silence short-circuit.
6. **No hardware-aware model profiles.** Users had to know that `tiny`, `base` and `small` have different memory/speed trade-offs.
7. **No project vocabulary prompt.** Generic Whisper had no knowledge of project paths or symbols. Technical dictation produced errors such as `Baroblicos Baroblic login.ts`, `validate user` and `get checkout`.
8. **No voice benchmark command or scored corpus.** Accuracy, technical identifier preservation, latency and long-recording stability were not measured by the product.
9. **Failed TUI transcription deleted the recording.** The `finally` block removed the audio even when the engine or model failed, preventing retry.
10. **No separate `voice config`, `voice profiles` or `voice vad` commands.** Model/profile/VAD discovery was not exposed.

## Initial measured voice baseline

Using the pinned real engine and `ggml-base` on synthetic SAPI/Piper samples:

| Sample | Baseline observation |
| --- | --- |
| English clean | exact |
| French clean | exact |
| English technical | `src/auth/login.ts` sometimes capitalized; `validate user`; `get checkout` |
| French technical | `Baroblicos Baroblic login.ts`; `Validat user`; `jit checkout` |
| French mixed | `Baroblicos` path; `NPM installé`; `Gitchekawa` |
| Arabic Piper | `[?]`-level identifier loss and high WER |

Without a project prompt, the base model scored WER `0.336`, CER `0.175`, identifier accuracy `0.444` on the six-sample synthetic suite. With `ggml-small` the same suite scored WER `0.277`, CER `0.129`, identifier accuracy `0.5`, but each sample took about three times longer.

## Action chosen

Priority was the voice intelligence overhaul:

- Add deterministic preprocessing and silence reporting.
- Add a pinned Silero VAD model with automatic use only for recordings at or above a configurable threshold.
- Fix long-recording transcription by parsing whisper.cpp JSON output.
- Add hardware profiles and an explicit model picker.
- Add an index-derived local-only vocabulary prompt.
- Add a scored benchmark command.
- Add TUI retry/discard for failed transcriptions.
- Keep the original engine and avoid a proprietary hosted dependency.

## Constraints and non-goals

- No GUI or web dashboard.
- No mandatory cloud transcription.
- No automatic submission of a transcript.
- No claim that untested platforms work.
- No silent download or execution of unverified model files.
- No broad rewrite of upstream session, provider, MCP or permission systems.

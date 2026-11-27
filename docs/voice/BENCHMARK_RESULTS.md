# Voice benchmark results

## Corpus

This is a small synthetic engineering corpus, not a production accuracy claim.
Run `scripts/voice-corpus.ps1` on Windows to regenerate the SAPI samples; the
checked-in `docs/voice/corpus/manifest.json` records the exact references.
Audio is not committed. Add Arabic/Piper samples only with a verified license.

| Sample | Source | Reference | Category |
| --- | --- | --- | --- |
| en-clean | existing local sample | `Hello World. This is a local transcription test for OCX.` | clean |
| fr-clean | Windows SAPI French voice | `Bonjour, ceci est un test de transcription locale pour OCX. Il fonctionne sans Internet.` | clean |
| en-technical | Windows SAPI English voice | `Open the file src/auth/login.ts and call validateUser before running git checkout.` | technical |
| fr-technical | Windows SAPI French voice | `Ouvre le fichier src/auth/login.ts et appelle validateUser avant de lancer git checkout.` | technical |
| fr-mixed | Windows SAPI French voice | `Ouvre le fichier src/auth/login.ts, puis lance npm install et git checkout.` | mixed |
| ar-piper | Piper Arabic voice `ar_JO-kareem-medium` | `مرحبا، هذا اختبار للتعرف على الكلام محليا. OCX يعمل دون إنترنت.` | synthetic |

SAPI and Piper are text-to-speech, not human recordings. Audio files are not committed; the manifest is local. Reference transcripts are supplied by the evaluator. Verify voice-model licensing before redistributing generated audio.

## Method

Command shape:

```text
ocx voice benchmark --manifest <manifest.json> --model <tiny|base|small> --json --report <file>
```

The command computes:

- WER on normalized lowercase words.
- CER on normalized characters with spaces removed.
- Exact technical identifier preservation for paths, function calls, camelCase/PascalCase/snake_case/ALLCAPS and known terms.
- Latency from whisper.cpp and audio duration.
- Observed RSS before and after the run.

It does not claim peak memory.

## Results

### Base model, no project prompt

| Metric | Value |
| --- | ---: |
| WER | 0.336 |
| CER | 0.175 |
| Identifier accuracy | 0.444 |
| Latency | 18.3 s |
| Audio | 45.5 s |
| RTF | 0.40 |

### Small model, no project prompt

| Metric | Value |
| --- | ---: |
| WER | 0.277 |
| CER | 0.129 |
| Identifier accuracy | 0.500 |
| Latency | 61.0 s |
| Audio | 45.5 s |
| RTF | 1.34 |

### Base model, project prompt

| Metric | Value |
| --- | ---: |
| WER | 0.153 |
| CER | 0.061 |
| Identifier accuracy | 0.722 |
| Latency | 17.0 s |
| Audio | 45.5 s |
| RTF | 0.37 |

### Small model, project prompt

| Metric | Value |
| --- | ---: |
| WER | 0.103 |
| CER | 0.046 |
| Identifier accuracy | 0.833 |
| Latency | 62.1 s |
| Audio | 45.5 s |
| RTF | 1.36 |

### Per-sample with prompt

| Sample | Base WER | Base identifier | Small WER | Small identifier |
| --- | ---: | ---: | ---: | ---: |
| en-clean | 0.000 | 1.000 | 0.000 | 1.000 |
| fr-clean | 0.000 | 1.000 | 0.000 | 1.000 |
| en-technical | 0.000 | 1.000 | 0.000 | 1.000 |
| fr-technical | 0.067 | 0.667 | 0.000 | 1.000 |
| fr-mixed | 0.071 | 0.667 | 0.071 | 1.000 |
| ar-piper | 0.636 | 0.000 | 0.545 | 0.000 |
| ar-piper, arabic-dialectal | 0.727 | 0.000 | — | — |

### Final build with speech-aware auto gain

Measured at build `52855ba` on the same corpus with `base` + `balanced` and `voice.autoGain: true`:

| Metric | Value |
| --- | ---: |
| WER | 0.126 |
| CER | 0.056 |
| Identifier accuracy | 0.722 |
| Latency | 32.7 s |
| Audio | 45.5 s |
| RTF | 0.72 |

English clean and English technical were exact. French clean scored 0.071, French technical 0.067, French mixed 0.071 and Arabic Piper 0.545. The 36.7 s technical sample scored WER 0.037, identifier accuracy 0.9 and 13.9 s (RTF 0.38).

The speech-presence check, non-speech masking and auto gain add processing time, so latency is higher than the earlier raw-audio runs.

Quiet and noisy input checks:

- An English technical sample attenuated to −30 dB (peak −32.8 dBFS) was detected by Silero, boosted 36.7x (+31.3 dB), and transcribed exactly in 5.2 s.
- The loud original received 1x gain and was also exact.
- A noise-only recording returned empty text with gain 0.
- A 30.1 s clip with 7 s of speech and a 23 s noise tail returned only the expected 11-word sentence, exactly; non-speech masking removed the tail.
- The words-per-second and repeated-4-gram guards are unit-tested; no real looping hallucination was reproduced with this model and corpus.

### Base model, project prompt, fast decode

Measured at the previous build (`9ea613f`) on the same host and corpus with `voice.decode: fast`:

| Metric | Value |
| --- | ---: |
| WER | 0.158 |
| CER | 0.071 |
| Identifier accuracy | 0.722 |
| Latency | 20.0 s |
| Audio | 45.5 s |
| RTF | 0.44 |

WER by language: English 0.05, French 0.07, Arabic 0.636. Identifier accuracy matched the balanced profile on this corpus.

Short clips are dominated by model load, so the latency gain there is small. On a 36.7 s technical sample, `fast` completed in 7.4 s (WER 0.062, RTF 0.20) versus 14.3 s at `balanced`. The gain comes mainly from skipping temperature-fallback retries on difficult or long audio.

The experimental Arabic dialectal fine-tune scored worse WER on the synthetic MSA sample (`0.727` vs `0.545` for base) while being much slower. It is offered for evaluation on dialectal speech, not as a measured MSA improvement.

## Long-recording test

A 34-second sample of five repeated English sentences:

| Configuration | WER | CER | Latency | Segments |
| --- | ---: | ---: | ---: | ---: |
| VAD auto at 30 s | 0 | 0 | 9.2 s | 5 |
| VAD off | 0 | 0 | 10.4 s | 5 |

This also verifies the long-recording truncation fix.

## Project-index prompt test

A one-file project was indexed:

```text
src/auth/login.ts
export function validateUser() { ... }
```

`ocx voice transcribe` on `en-technical` produced:

```text
Open the file src/auth/login.ts and call validateUser before running git checkout.
```

Without the index prompt, the same audio produced `validate user` and `get checkout`.

## Interpretation

- The project prompt is the largest measured accuracy gain for developer dictation.
- The small model improves WER and identifier accuracy but is about 3.3x slower on this CPU.
- The base model is the right default for interactive latency.
- `fast` decode roughly halves latency on long or difficult audio without losing identifiers on this corpus; short clips remain model-load bound.
- Speech-aware auto gain is the largest robustness gain for real microphones: it recovered −30 dB speech exactly and left noise-only clips empty.
- Arabic is not production-grade with these models. A larger model, dialect data and human-verified references are required.
- The corpus is synthetic and small; these numbers are not a general accuracy claim.

## Reproduction

```text
ocx voice benchmark --manifest <manifest.json> --model base --json --report base.json
ocx voice benchmark --manifest <manifest.json> --model small --json --report small.json
```

Use the same host, engine, model files, corpus and prompt settings when comparing results.

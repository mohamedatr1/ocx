# Speech engine comparison

## Decision

OCX keeps whisper.cpp as the default local engine.

The decision is based on deployment and dependency properties, plus measured base/small results. It is not a claim that whisper.cpp is the most accurate engine available.

## Candidates reviewed

| Engine | Runtime | Model format | Cross-platform | License | Assessment |
| --- | --- | --- | --- | --- | --- |
| whisper.cpp | native C/C++ binary | GGML | Windows, macOS, Linux, ARM | MIT | **Selected**: single local binary, no Python, existing integration, VAD support |
| faster-whisper | Python + CTranslate2 | CTranslate2 | Windows/macOS/Linux | MIT | Strong candidate; requires a Python runtime and a separate packaging/update path |
| OpenAI Whisper | Python + PyTorch | PyTorch | Windows/macOS/Linux | MIT | Heavy dependency; not suitable as the default CLI dependency |
| Hosted APIs | network | proprietary | any | proprietary | Rejected as a required path; privacy and paid dependency |

`faster-whisper` was not installed or benchmarked on this host. It remains a documented candidate for a future optional backend; claiming measured parity without running it would be false.

## Measured model comparison

Six-sample synthetic suite (English/French clean and technical, French mixed, Arabic Piper), base and small with the same project prompt:

| Model | WER | CER | Identifier accuracy | Total latency | Audio | RTF |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| base | 0.153 | 0.061 | 0.722 | 19.2 s | 45.5 s | 0.42 |
| base + auto gain (final) | 0.126 | 0.056 | 0.722 | 32.7 s | 45.5 s | 0.72 |
| small | 0.103 | 0.046 | 0.833 | 63.5 s | 45.5 s | 1.40 |

The small model improves relative WER by about 20% and identifier accuracy by about 15%, but is roughly 3.3x slower on this 4-core/8-thread CPU-only host. That is why `balanced` (base) remains the default and `high_accuracy` (small) is opt-in. The final build's speech-aware auto gain improved base WER to 0.126; small was not rerun with the new front end, so its row is the earlier raw-audio result.

Decode mode changes latency more than accuracy on this corpus. `base` with `fast` scored WER 0.158 and identifier accuracy 0.722 at 20.0 s (RTF 0.44) on the six-sample suite, within run-to-run noise of base with `balanced`, but completed a 36.7 s technical sample in 7.4 s versus 14.3 s. Short clips are dominated by model load; long or difficult audio benefits most from skipping fallback retries.

## Per-sample observations

With the project prompt:

- English clean: base exact, small exact.
- French clean: base exact, small exact.
- English technical: base exact, small exact.
- French technical: base had one path token wrong; small exact.
- French mixed: base had one path token wrong; small exact path, minor separator error.
- Arabic Piper: base WER 0.636, small WER 0.545; neither is production-grade for Arabic.

## Why not replace whisper.cpp now

- Replacing the engine would add a Python runtime, package installation, virtual environments and a second update/security surface.
- The current binary already works on the six target builds and supports VAD, JSON output and prompts.
- The largest accuracy gain came from the project vocabulary prompt and the long-recording JSON fix, not from swapping the engine.
- A future optional `faster-whisper` backend can be added behind a capability check without changing the default.

## Arabic dialectal model

OCX now offers an optional Apache-2.0 fine-tune:

`oddadmix/whisper-large-v3-turbo-arabic-dialectal-v2`, converted to GGML q5_0 by `JoaoZaokk`.

- Size: 574,041,195 bytes
- SHA-256: `325b7dc691ac04174d91abbd58af74543236a146b87ea2f2f9ecfd9b260a9b6a`
- Install: `ocx voice setup --model arabic-dialectal --yes`
- Profile: `arabic_dialectal`

It is slower on CPU than base/small. On the synthetic Piper MSA sample it corrected `للتعروف` to `للتعرف` and improved readability, but still missed `مرحبا` and `إنترنت`; its WER was `0.727` versus `0.545` for base on that sample. It is an optional experimental option for dialectal speech, not a measured improvement on MSA and not a production guarantee.

## Open work

- Benchmark faster-whisper/CTranslate2 on the same corpus before considering it as an optional backend.
- Evaluate a larger Whisper model for Arabic and dialectal speech.
- Build a natural-speech corpus with human-verified references.
- Measure peak memory rather than only observed RSS.
- Test on native macOS and Linux runners.

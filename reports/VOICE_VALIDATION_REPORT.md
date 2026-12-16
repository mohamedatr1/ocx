# Voice validation report

> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).


Date: 2026-11-28

## Implemented

- Local whisper.cpp capture/transcription, VAD, speech-aware auto gain,
  non-speech masking, confidence filtering, hallucination guards and Arabic/
  French/English normalization.
- TUI review before insertion; `/voice stop`; progress panel; text-only mode.
- Benchmark harness supports WER/CER, identifiers, latency and observed RSS.

## Synthetic evidence

| Metric | Base + prompt | Small + prompt |
| --- | ---: | ---: |
| WER | 0.153 | 0.103 |
| CER | 0.061 | 0.046 |
| Identifier accuracy | 0.722 | 0.833 |

Final-base auto-gain run: WER **0.126**, CER **0.056**, identifier **0.722**,
latency 32.7 s for 45.5 s audio. Arabic Piper sample remained poor (WER
0.545–0.727); it is synthetic and not a dialect claim.

## Blocked

- Human English/French/Algerian Arabic/code-switch corpus and consent.
- Independent reference scoring/review.
- Hallucination/deletion/false-rejection rates on natural speech.
- Peak memory and noise matrix.
- Android local OCX whisper parity.

No human-verified accuracy claim is made.

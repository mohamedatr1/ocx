# Voice Evaluation

Status: **OWNER REAL-VOICE VALIDATION PASSED (2026-12-16)** / formal human
multilingual corpus scoring not claimed  
Source: OCX `1.0.0`; engine `v2.4.3`

## Implemented components

- whisper.cpp engine/model resolution and pinned model metadata;
- microphone capture/device listing and bounded recording;
- Silero VAD option, speech-only auto gain and non-speech masking;
- language handling including Arabic and mixed-language normalization;
- technical vocabulary/project vocabulary;
- hallucination/boilerplate rejection and confidence behavior;
- optional AI transcript polish with validation;
- TUI review-before-insert; nothing is submitted automatically.

## Evidence

- Voice unit/synthetic tests pass in the OCX suite (engine, download, language,
  mixed, confidence, hallucination, polish, WAV, VAD, vocabulary).
- Owner field validation on the real Android app: real voice dictation was
  tested with real speech and reported working well (`docs/remote/PHYSICAL_VALIDATION.md`).
- No consent-based human multilingual corpus with independent WER/CER scoring
  was produced; this remains an explicit non-claim, not a production blocker
  for the documented supported scope.

## Required human evaluation (if a multilingual accuracy claim is desired)

Consent-based recordings of English, French, Algerian Arabic and code-switching,
including technical commands and noisy speakers. Report WER, CER, technical-term
accuracy, command-interpretation accuracy, latency, false execution intent and
correction frequency.

## Safety rule

Transcription is not authority. Consequential commands require explicit user
confirmation and policy approval; uncertain transcription must not silently
become an executable command.

## Verdict

Synthetic regression coverage plus owner real-voice validation. Do not claim
human-scored multilingual WER/CER quality without the corpus above.

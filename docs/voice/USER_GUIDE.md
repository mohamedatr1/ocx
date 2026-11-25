# Voice user guide

## Setup

```text
ocx voice setup
```

For Arabic or dialectal Arabic, install the fine-tuned model explicitly:

```text
ocx voice setup --model arabic-dialectal --yes
```

This downloads:

- a pinned whisper.cpp engine for the current platform
- the balanced `ggml-base` model
- the pinned Silero VAD model

All downloads are SHA-256 verified. Use `--profile lightweight`, `--profile balanced`, `--profile high_accuracy`, `--profile arabic_dialectal` or `--profile custom --model tiny|base|small|arabic-dialectal`.

```text
ocx voice profiles
ocx voice models
ocx voice vad
```

## Configuration

```text
ocx voice config
ocx config set voice.profile balanced
ocx config set voice.vad true
ocx config set voice.vadMinSeconds 0
ocx config set voice.normalize false
ocx config set voice.developerVocabulary true
```

`voice.normalize` is off by default. Enabling it applies a capped +6 dB gain to quiet recordings; aggressive gain can amplify room noise and cause hallucinated text.

`voice.vad: false` is the default. Set `voice.vad: true` for long or noisy recordings; `voice.vadMinSeconds` defaults to 30.

## Transcribe a file

```text
ocx voice transcribe --file path/to/audio.wav --language en
ocx voice transcribe --file path/to/audio.wav --language auto --json
```

The result is checked locally. Nothing is submitted.

## Dictate

```text
ocx voice dictate --seconds 15 --language en
```

The CLI records for the requested duration, previews the transcript and never submits it.

## TUI

```text
/voice
```

The menu includes:

- Start recording
- Stop and transcribe
- Choose microphone
- Choose language
- Choose model
- Voice status
- List microphones
- List models
- Download engine and model
- Speak text
- Clean voice files

While recording, the footer shows `● REC`, a live 16-bar meter, elapsed time, microphone/language and a clickable `■ Stop` button.

The transcript opens in an editable dialog. Press Enter to insert it into the focused composer. Nothing is submitted. Failed transcription keeps the recording and exposes `/voice retry` and `/voice discard`.

## Languages

`--language` accepts `auto` or any two- or three-letter Whisper code. Common names such as `english`, `french` and `arabic` are mapped to codes.

Current evidence:

- English and French clean speech: exact on the tested samples.
- English technical speech with a project prompt: exact.
- French technical speech with `small` and a project prompt: exact on the tested sentence.
- Arabic: `base`/`small` are not production-grade. Use `--model arabic-dialectal` for MSA/dialectal speech; it is larger and slower, and still needs human-verified dialect data before a production claim.

## Mixed Arabic and English

Whisper often writes English technical words in Arabic script when the surrounding language is Arabic. OCX post-processes known loanwords into Latin script before the transcript review:

```text
أستخدم تايب سكريبت ورياكت مع جيت هاب
-> أستخدم TypeScript وReact مع GitHub
```

This is a conservative dictionary, not a translation layer. Ordinary Arabic words are left alone, and the raw engine text remains available in JSON output under `raw`. Disable it with:

```sh
ocx config set voice.mixedLanguage false
```

The review dialog remains the final authority. Nothing is submitted automatically.

## Custom terminology

Add names that Whisper should preserve but that are not in the project source:

```sh
ocx config set voice.vocabulary '["OpenCode","TypeScript","PostgreSQL","git checkout"]'
```

These terms are appended to the local vocabulary prompt. They are never sent anywhere except the local engine. The prompt works with an index or with the bounded repository fallback.

## Project vocabulary

If the project has an OCX index, dictation uses a bounded local prompt built from project paths and symbols:

```text
ocx index build
ocx voice transcribe --file audio.wav --language en
```

The prompt improves identifiers such as `src/auth/login.ts` and `validateUser`. It never leaves the machine.

## Benchmark

Create a JSON manifest:

```json
{
  "samples": [
    {
      "id": "en-clean",
      "audio": "audio/en-clean.wav",
      "text": "Reference transcript.",
      "language": "en",
      "category": "clean",
      "prompt": "Optional per-sample technical prompt."
    }
  ]
}
```

Run:

```text
ocx voice benchmark --manifest manifest.json --model base --json --report base.json
```

Diagnose the microphone and input level:

```text
ocx voice diagnose --seconds 5 --language en
```

It reports peak, RMS, clipping, silence and a transcript. Add `--keep-audio` to retain the WAV for inspection. Use it if recognition is unexpectedly poor.

The report includes WER, CER, identifier accuracy, latency and observed RSS. It is not a peak-memory or natural-speech accuracy claim.

## Privacy

- Audio stays local.
- Transcripts stay local unless the user copies them.
- The project prompt contains paths and symbols only and stays local.
- Temporary audio is deleted after success, cancellation, retry/discard or cleanup.
- A failed transcription keeps the recording only until retry/discard/cleanup.
- No cloud transcription fallback exists.
- No transcript is submitted automatically.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| no recorder | install ffmpeg (Windows/macOS) or alsa-utils/pipewire (Linux) |
| no engine | `ocx voice setup` or set `voice.enginePath` |
| no model | `ocx voice setup` or set `voice.modelPath` |
| no VAD model | `ocx voice vad` |
| silent recording | check the selected microphone and input level |
| poor technical accuracy | build the project index; try `--profile high_accuracy` |
| Arabic errors | install/select `arabic-dialectal`; human-verified dialect data is still required |
| transcription timeout | raise `voice.maxSeconds` or use a smaller model |
| failed transcription | `/voice retry` or `/voice discard` in the TUI |

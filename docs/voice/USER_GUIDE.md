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
ocx config set voice.autoGain true
ocx config set voice.normalize false
ocx config set voice.developerVocabulary true
ocx config set voice.polish off
```

Enable AI cleanup explicitly in the TUI with `/voice polish on`, or persist it with `voice.polish: "ai"`. Only the transcript is sent to the selected model provider; audio stays local.

`voice.autoGain` is on by default. OCX runs the pinned Silero VAD to confirm that speech is present, then boosts only the speech region toward a safe peak (up to +32 dB). This makes quiet laptop and headset microphones usable. If no speech is detected, the transcript stays empty instead of amplifying room noise. The review dialog reports a large boost; raise the operating-system input level if that happens often.

`voice.normalize` is the legacy fixed +6 dB boost and only applies when automatic gain is disabled.

Speech-aware gain uses `whisper-vad-speech-segments`, which ships with the pinned whisper.cpp engine. If that tool or the Silero model is missing, OCX falls back to a near-silence check and does not boost the recording. Build whisper.cpp with its examples or point `OCX_WHISPER_VAD_BIN` at the tool to enable it.

### Noise and hallucination protection

OCX masks audio outside the detected speech regions, so pauses, fan noise and room rumble are not decoded. It also rejects transcripts that are not plausible:

- known Arabic/English/French subtitle or subscribe boilerplate,
- more than 9 words per second of detected speech (at least 12 words), or
- a 4-word phrase repeated three or more times.

Common Arabic spelling errors are repaired locally before review; the engine text remains in `raw`. A rejected transcript is not inserted. The TUI shows the reason and the CLI keeps the engine text in `raw` for diagnosis. The live recording toast names the actual microphone and warns when the selected device looks like a webcam or virtual input; choose the headset or built-in microphone array for better results.

## Speed and accuracy

`voice.decode` selects the decoding strategy:

| Mode | Behavior | Use |
| --- | --- | --- |
| `fast` | greedy decoding, no temperature fallback | lowest latency |
| `balanced` | default beam search with fallback | default |
| `accurate` | wider beam search | maximum accuracy, slower |

`base` with `balanced` is the recommended default. `fast` is the lowest-latency option but can lose identifiers on difficult audio. `small` with `balanced` or `accurate` is the maximum-accuracy option and is roughly 3x slower on CPU.

```sh
ocx config set voice.decode balanced
ocx config set voice.modelPath "C:\\path\\to\\ggml-base.bin"
```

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
- AI transcript polish: on/off
- Voice status
- List microphones
- List models
- Download engine and model
- Speak text
- Clean voice files

While recording, the footer shows `● REC`, a live 16-bar meter, elapsed time, microphone/language and a clickable `■ Stop` button. While transcribing or polishing, a persistent progress panel shows the stage and elapsed time; the footer keeps a compact stage indicator if the panel is closed.

The transcript opens in an editable dialog. Press Enter to insert it into the focused composer. Nothing is submitted. Failed transcription keeps the recording and exposes `/voice retry` and `/voice discard`. If AI polish is enabled, the dialog identifies the model and the original locally cleaned text remains available for comparison.

## Languages

`--language` accepts `auto` or any two- or three-letter Whisper code. Common names such as `english`, `french` and `arabic` are mapped to codes.

Current evidence:

- English and French clean speech: exact on the tested samples.
- English technical speech with a project prompt: exact.
- French technical speech with `small` and a project prompt: exact on the tested sentence.
- Arabic: `base`/`small` are functional but not production-grade on their own. Local cleanup fixes common errors; AI polish can improve readability. The optional arabic-dialectal fine-tune is larger, slower and still needs human-verified dialect data before a production claim.

## Mixed scripts and technical terms

Whisper often writes English technical words in the surrounding script. OCX post-processes known loanwords into Latin script before the transcript review:

```text
أستخدم تايب سكريبت ورياكت مع جيت هاب
-> أستخدم TypeScript وReact مع GitHub

использую тайпскрипт и реакт
-> использую TypeScript и React

χρησιμοποιώ τάιπσκριπτ και ρίακτ
-> χρησιμοποιώ TypeScript και React
```

Built-in dictionaries cover Arabic/Persian/Urdu script, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana and Hangul. Ordinary prose is not translated, and `raw` keeps the engine output.

Add your own mappings for any language or spelling:

```jsonc
{
  "voice": {
    "transliterations": {
      "тайпскрипт": "TypeScript",
      "मेरा-शब्द": "MyTerm"
    }
  }
}
```

Disable the layer with:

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

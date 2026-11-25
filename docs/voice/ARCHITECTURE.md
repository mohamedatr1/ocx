# Voice architecture

## Pipeline

```text
microphone
  -> ffmpeg/arecord/parecord (16 kHz mono PCM16 WAV)
  -> built-in WAV parse + preprocessing
       - DC offset removal
       - clipping and level statistics
  -> Silero speech-presence check (whisper-vad-speech-segments)
       - no speech -> empty transcript, no gain
       - speech ranges -> speech-region auto gain (up to +32 dB)
       - non-speech audio is masked so pauses and room noise are not decoded
  -> optional Silero VAD segmentation for long clips
  -> whisper.cpp
       - JSON output with all segments
       - optional project vocabulary prompt
  -> sanity guard: reject implausible words-per-second or repeated loops
  -> developer-term normalisation
  -> multi-script technical loanword normalisation (Arabic/Persian/Urdu, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana, Hangul, custom)
  -> local review dialog
  -> explicit user insertion
```

Nothing is submitted automatically.

## Capture

`voice/capture.ts` uses:

- Windows/macOS: ffmpeg DirectShow or AVFoundation.
- Linux: arecord or parecord.
- 16 kHz, mono, PCM16 WAV.
- A stop request via ffmpeg `q` or SIGINT.
- A five-second stop timeout before force-kill.

## Preprocessing

`voice/wav.ts`:

- Removes the DC mean and applies an 80 Hz high-pass filter to remove rumble.
- Uses the pinned Silero model through `whisper-vad-speech-segments` to confirm speech before inference.
- Boosts only the detected speech region toward a -3 dBFS peak, with a maximum gain of 40x (+32 dB).
- Masks audio outside padded speech ranges (120 ms pad, 250 ms merge), so silence and room noise are not amplified or decoded.
- Leaves loud input untouched and never attenuates.
- Falls back to a near-digital-silence check when the VAD tool or model is unavailable; automatic gain and masking are skipped in that case.
- Reports peak, RMS, clipping ratio, linear gain and a silence flag. The review dialog reports a large boost so the user can correct the operating-system input level.

## Anti-hallucination guard

Whisper can invent text when it is fed noise or when its decoder loops. OCX combines three deterministic guards:

- VAD-confirmed speech only; non-speech regions are zeroed before inference.
- A words-per-second check rejects transcripts that are too long for the detected speech (more than 9 words per second, at least 12 words).
- A repeated 4-gram check rejects decoding loops that repeat the same phrase three or more times.

A rejected transcript keeps the engine output in `raw`, returns empty `text`, and carries a `warning` for the TUI/CLI. Nothing is inserted into the prompt.
- Skips inference entirely for a silent recording.
- Resamples to 16 kHz with linear interpolation.
- Uses ffmpeg as a fallback for non-PCM formats, then applies the same preprocessing.

## VAD

`voice/vad.ts` pins `ggml-silero-v6.2.0.bin` from `ggml-org/whisper-vad`:

- SHA-256: `2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987`
- Size: 885,098 bytes
- License: MIT (Silero VAD, ggml-org conversion)
- Download is explicit (`ocx voice vad` or `voice setup`) and hash-verified.
- `voice.vad` defaults to false for maximum word completeness; `voice.vadMinSeconds` defaults to 30.
- When enabled, VAD uses conservative segmentation: 200 ms minimum speech, 300 ms minimum silence, 200 ms padding and 0.2 s overlap.
- Set `voice.vadMinSeconds` to `30` to skip VAD for short dictation.
- Set `voice.vad` to false to disable it.

On a 34-second repeated-speech sample VAD preserved WER 0 and reduced latency from 10.4 s to 9.2 s. On short technical samples applying VAD to everything previously tripled latency, which is why the auto threshold exists.

## Engine invocation

`voice/whisper.ts` calls the local `whisper-cli` with:

- `-m <model>`
- `-f <preprocessed wav>`
- `-l <language|auto>`
- `-oj -of <base>` (all segments in JSON)
- `-np` (quiet)
- optional `-t <threads>`
- optional `--prompt <project vocabulary>`
- decode mode: `fast` (greedy, no fallback), `balanced` (default), or `accurate` (wider beam)
- optional `--vad -vm <silero model>` only above the threshold

The JSON `transcription` array is joined into the final text. This fixed a real defect where `-otxt -nt` wrote only the first segment of a long recording.

## Model profiles

`voice/profiles.ts`:

| Profile | Model | Approximate model file | Estimated memory |
| --- | --- | ---: | ---: |
| lightweight | tiny | 78 MB | ~150 MB |
| balanced | base | 148 MB | ~300 MB |
| high_accuracy | small | 488 MB | ~800 MB |
| custom | user | user | user |

Recommendation is conservative:

- under 8 GiB RAM: lightweight
- 32 GiB+ and 12+ CPUs: high_accuracy
- otherwise: balanced

The recommendation is informational; the default remains balanced.

## Project vocabulary

`voice/vocabulary.ts` reads the local index for the current project:

- up to 20 file paths and 60 symbols
- builds a bounded prompt (800 characters)
- passes it only to the local engine

Example prompt:

```text
Technical software dictation. Preserve these names exactly: src/auth/login.ts, validateUser, git checkout.
```

This produced an exact English technical transcript in the end-to-end test and reduced WER from 0.336 to 0.153 on the synthetic suite with the base model.

## Developer normalisation

`voice/developer.ts` applies deterministic, conservative mappings for common split terms:

- `type script` -> `TypeScript`
- `get hub` -> `GitHub`
- `post gress` -> `PostgreSQL`
- `get checkout` -> `git checkout`
- `api` -> `API`

URLs, paths and `functionCall()` tokens are masked before replacement and restored afterwards. The raw engine text is retained in `raw`.

## Review and retry

The TUI:

- shows a live 16-bar meter, timer, microphone/language and clickable Stop while recording
- opens an editable transcript dialog
- inserts only after explicit Enter
- shows a clear error and keeps the recording if transcription fails
- exposes `/voice retry` and `/voice discard`
- deletes retained audio on cleanup or successful insertion

## Privacy

- Audio and transcripts stay local.
- The project prompt contains paths/symbols only and stays local.
- No cloud transcription fallback exists.
- Model and VAD downloads contact Hugging Face only and are hash-verified.
- No automatic prompt submission occurs.

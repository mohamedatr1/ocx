# Voice input and output

OCX provides local voice input for coding tasks. Audio and transcripts stay on the machine in the default path. There is no cloud transcription fallback.

## What works without extra setup

- WAV parsing and conversion to 16 kHz mono.
- Audio-file transcription when a whisper.cpp engine and model are present.
- Transcript preview, code-aware suggestions, manual paste and cleanup; nothing is submitted automatically.
- Platform diagnostics for missing tools and verified engine/model downloads.

## What requires local installation

- **Recognition engine**: `ocx voice setup` downloads a pinned whisper.cpp CLI release for Windows x64 and Linux x64, verifies SHA-256, validates archive entries and extracts it under the OCX data root. macOS has no pinned CLI asset in this release; install whisper.cpp and set `voice.enginePath` (or `OCX_WHISPER_BIN`).
- **Recognition model**: `ocx voice setup --model tiny|base|small` downloads a checksum-pinned model from `ggerganov/whisper.cpp` on Hugging Face.
- **Microphone capture**: `ffmpeg` (Windows DirectShow or macOS AVFoundation) or `arecord`/`parecord` (Linux). `ocx voice devices` lists what was found. This is an external runtime dependency, not bundled.
- **Speech output (optional)**: a Piper binary and `.onnx` voice configured under `voice.tts`.

## Commands

```sh
ocx voice status
ocx voice devices
ocx voice setup --model base
ocx voice models
ocx voice transcribe --file sample.wav --language en
ocx voice dictate --seconds 10 --language en
ocx voice speak "Verification completed"
ocx voice remove-model --id base
ocx voice clean --yes
```

`dictate` requires `--yes` in a non-interactive session. It records, transcribes, prints the raw transcript and suggestions, and never submits a prompt.

## Engine manifest

| Platform | Asset | Size | SHA-256 (first 16) |
| --- | --- | --- | --- |
| win32-x64 | `whisper-bin-x64.zip` (v1.9.2) | 8,194,445 | `49dcc16de826f20b` |
| linux-x64 | `whisper-bin-ubuntu-x64.tar.gz` (v1.9.2) | 9,497,583 | `46811a3ecf584307` |

The engine is MIT-licensed. Archives are verified, listed, checked for absolute/traversal paths and link entries before extraction, extracted into a private staging directory, and checked again for symlinks. Full hashes are in `packages/ocx/src/voice/engine.ts`.

## Model manifest

| ID | Size | SHA-256 (first 16) | License |
| --- | --- | --- | --- |
| tiny | 77,691,713 | `be07e048e1e599ad` | MIT (OpenAI Whisper weights via whisper.cpp) |
| base | 147,951,465 | `60ed5bc3dd14eea8` | MIT |
| small | 487,601,967 | `1be3a9b2063867b9` | MIT |

Full hashes are in `packages/ocx/src/voice/models.ts` and the generated SBOM. Downloads are rejected if the hash or the final host does not match.

## Language support

`--language` accepts `auto` or any two- or three-letter Whisper language code (`en`, `fr`, `ar`, `de`, `es`, `ja`, `zh`, ...). The multilingual models support many languages, but accuracy varies by model, dialect and domain. Arabic dialects are not claimed as fully supported; test with your own corpus. `auto` may misdetect short utterances.

## Privacy

- No network request is made by `transcribe` or `dictate`.
- Temporary audio is deleted after transcription unless `--keep-audio` or `voice.keepAudio` is set.
- Retained audio goes to `<data>/voice` and can be removed with `ocx voice clean`.
- Transcripts are not written to logs.
- `voice setup` is the only voice command that uses the network; it verifies SHA-256 and prints progress to stderr.

## TUI commands

The OCX TUI registers a dedicated `/voice` command plus shortcuts for the other OCX features:

```text
/voice                         menu: start/stop, microphone, language, status, models, setup, speech, cleanup
/voice start                   start recording with the selected microphone and language
/voice stop                    stop, transcribe locally, review and insert
/voice cancel                  discard the current recording
/voice mic                     choose one of the detected microphones
/voice language de             set any two- or three-letter Whisper language code
/voice language Spanish        common language names are mapped to codes
/voice status
/voice devices
/voice setup base
/voice transcribe C:\audio\sample.wav
/voice speak "Verification completed"
/voice clean
/ocx <command> [args]          run any OCX command and show its output
/index /memory /security /verify /doctor /eval /model /config /upstream
```

`/voice start` begins recording with no fixed duration. While recording, the prompt footer shows a live 16-bar microphone waveform, elapsed time, the selected microphone and the language. Speak for as long as you need, then run `/voice stop` or click the **■ Stop** button in the footer: the recording is transcribed locally and an editable transcript preview opens. Confirming inserts the text into the focused composer; nothing is submitted. `/voice` also opens a menu with the same actions, including microphone and language selection. The selected microphone and language persist in TUI plugin storage. Every two- or three-letter Whisper language code is accepted, plus `auto`; common language names are mapped to codes. The insertion uses the renderer's focused editor and does not patch the TUI composer. Update activation is intentionally blocked from `/ocx`; run `ocx update` from a terminal.

## Limitations

- English and French were verified end-to-end with real local models; Arabic was verified with a Piper-generated sample and showed expected base-model errors. Dialect accuracy is not claimed.
- Engine downloads are pinned for Windows x64 and Linux x64. macOS needs a user-provided engine in this release.
- Microphone capture was exercised on Windows with a real input device (including cleanup); other OS capture paths require platform testing.
- Piper playback requires an OS player (`ffplay`, `afplay`, `aplay`, or `paplay`). If none is found, the WAV is kept and the path is printed.
- The TUI uses explicit start/stop recording. The terminal one-shot `ocx voice dictate` still accepts `--seconds` for scripted use.

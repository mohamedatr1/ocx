> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, **INTERNAL VALIDATION READY — not production ready**. Canonical evidence: [`docs/engineering/OCX_PHASE_0_14_EVIDENCE.md`](engineering/OCX_PHASE_0_14_EVIDENCE.md), [`reports/FINAL_REPORT.md`](../reports/FINAL_REPORT.md).

# Voice input and output

OCX provides local voice input for coding tasks. Audio and transcripts stay on the machine in the default path. There is no cloud transcription fallback and no automatic prompt submission. Optional TUI AI polish sends only the transcript to the selected model provider after an explicit opt-in.

## What works without extra setup

- WAV parsing, preprocessing and conversion to 16 kHz mono.
- Audio-file transcription when a whisper.cpp engine and model are present.
- Transcript preview, code-aware suggestions, manual review and cleanup.
- Platform diagnostics for missing tools and verified engine/model/VAD downloads.

## What requires local installation

- **Recognition engine**: `ocx voice setup` downloads a pinned whisper.cpp CLI release for Windows x64 and Linux x64, verifies SHA-256, validates archive entries and extracts it under the OCX data root. macOS has no pinned CLI asset in this release; install whisper.cpp and set `voice.enginePath` (or `OCX_WHISPER_BIN`).
- **Recognition model**: `ocx voice setup --model tiny|base|small` or `--profile lightweight|balanced|high_accuracy` downloads a checksum-pinned model from `ggerganov/whisper.cpp` on Hugging Face.
- **VAD model**: `voice setup` and `voice vad` download `ggml-silero-v6.2.0.bin` from `ggml-org/whisper-vad`, with SHA-256 verification.
- **Microphone capture**: `ffmpeg` (Windows DirectShow or macOS AVFoundation) or `arecord`/`parecord` (Linux). `ocx voice devices` lists what was found. This is an external runtime dependency, not bundled.
- **Speech output (optional)**: a Piper binary and `.onnx` voice configured under `voice.tts`.

## Commands

```sh
ocx voice status
ocx voice config
ocx voice profiles
ocx voice devices
ocx voice setup --profile balanced
ocx voice setup --model base
ocx voice setup --model arabic-dialectal --yes
ocx voice vad
ocx voice diagnose --seconds 5 --language en
ocx voice diagnose --seconds 20 --language en --keep-audio
ocx voice models
ocx voice transcribe --file sample.wav --language en
ocx voice dictate --seconds 10 --language en
ocx voice benchmark --manifest manifest.json --model base --json
ocx voice speak "Verification completed"
ocx voice remove-model --id base
ocx voice clean --yes
```

`dictate` requires `--yes` in a non-interactive session. It records, transcribes, prints the raw transcript and suggestions, and never submits a prompt.

## Profiles

| Profile | Model | Model file | Estimated memory | Use |
| --- | --- | ---: | ---: | --- |
| lightweight | tiny | ~78 MB | ~150 MB | short commands, low-memory CPUs |
| balanced | base | ~148 MB | ~300 MB | default developer dictation |
| high_accuracy | small | ~488 MB | ~800 MB | better accuracy, slower CPU inference |
| arabic_dialectal | arabic-dialectal | ~574 MB | ~1.2 GB | experimental Arabic/MSA/dialectal, slower |
| custom | user-selected | user-selected | user-selected | explicit model/config |

`ocx voice profiles` reports the current hardware and recommendation. Recommendation is conservative: under 8 GiB RAM suggests lightweight; 32 GiB+ with 12+ CPUs suggests high_accuracy; otherwise balanced.

## VAD and long recordings

- `voice.vad` defaults to false for maximum word completeness.
- Enable it with `voice.vad: true` for long or noisy recordings.
- `voice.vadMinSeconds` defaults to 30 when VAD is enabled.
- `voice.normalize` is off by default; enabling it applies a capped +6 dB gain. Aggressive gain can turn room noise into hallucinated speech.
- When enabled, VAD uses the pinned Silero model with conservative segmentation.

A 34-second repeated-speech sample produced all five segments with WER 0. With VAD enabled it took 9.2 s versus 10.4 s without. The old `-otxt -nt` path wrote only the first segment; OCX now parses whisper.cpp JSON output.

## Speed and accuracy

`voice.decode` supports:

- `fast` — greedy decoding without temperature fallback, lowest latency.
- `balanced` — default beam search with fallback.
- `accurate` — wider beam search, slower.

`base` with `balanced` is the recommended default. `fast` is the lowest-latency choice but can lose identifiers on difficult audio. `small` is more accurate but takes roughly 3x longer on CPU. On the tested host, `fast` reduced a 36 s base-model transcription from about 14.3 s to 7-9 s.

## Quiet microphones

Laptop and headset microphones often deliver speech far below the level Whisper expects. `voice.autoGain` is on by default: OCX runs the pinned Silero VAD, confirms that speech is present, and boosts only the speech region toward a safe peak (up to +32 dB). Audio outside the speech regions is masked, so pauses and room noise are not decoded. If no speech is detected, the transcript stays empty instead of amplifying room noise. The review dialog reports a large boost; raise the operating-system input level if it appears often.

A post-transcription guard rejects implausible output: known Arabic/English/French subtitle and subscribe boilerplate, segments whose word-token confidence is below `0.3` (for two or more words), text that exceeds 9 words per second of detected speech, or a 4-word phrase repeated three or more times. Rejected text is not inserted; the engine output remains available in `raw` for diagnosis. Non-speech token suppression (`-sns`) is enabled for the local decoder by default, and full JSON token probabilities are recorded as `confidence` on each segment and the transcription.

## Arabic cleanup

Whisper's small models make repeatable Arabic mistakes. OCX repairs the unsafe, unambiguous ones locally before any review:

```text
محباً هذا اختبار للتعروف على الكلام محلية أو سيقس يعمل دون ان ترنت
-> مرحباً، هذا اختبار للتعرف على الكلام محلياً. OCX يعمل دون إنترنت.
```

The local pass repairs common greeting, `للتعرف`, split `إنترنت`, `OCX`, punctuation and spacing errors. It does not translate or rewrite ordinary prose. Technical terms and paths are left intact. Known hallucination phrases such as `شكراً لمشاهدة الفيديو`, `اشتركوا في القناة`, `Thank you for watching` and `Subtitles by` are discarded when they make up the entire transcript.

## AI transcript polish

AI polish is an explicit TUI opt-in:

```text
/voice polish on       enable cleanup with the active TUI model
/voice polish off      return to local-only transcription
/voice polish status   show the model and privacy state
```

Set `voice.polish: "ai"` in the configuration to make it persistent. `voice.polishModel` can pin a provider/model; otherwise the active TUI model is used. Only the transcript is sent; audio remains local. The request is constrained to correct spelling, grammar and punctuation, preserve Arabic/English technical terms and identifiers, and never translate or add content. Before insertion, OCX:

- rejects refusals, markdown notes, translations and implausibly long output;
- requires every extracted path, URL, command, acronym, number and identifier to survive unchanged;
- falls back to the locally cleaned transcript on timeout (15 seconds), provider failure, missing tokens or unsafe output;
- opens the editable review dialog with the accepted result. Nothing is submitted automatically.

CLI `voice transcribe` and `voice dictate` remain local-only; AI polish is a TUI feature because it uses the TUI's selected model and client connection.

## Progress and latency

While a recording stops, the composer shows a persistent progress panel through every stage: audio preparation, speech detection, local transcription, local cleanup and AI polish. The elapsed time updates live; the footer keeps a compact stage indicator if the panel is closed. There is no blank pause while the model works.

Latency improvements include non-speech token suppression and staged processing so the TUI reports preparation, inference and cleanup separately instead of showing a blank wait. For lower latency on short CPU dictation, set:

```jsonc
{ "voice": { "decode": "fast" } }
```

`fast` uses greedy decoding without temperature fallback. It is the lowest-latency mode and can lose identifiers on difficult audio; `balanced` remains the default. The first AI polish request can be slower while the provider warms up; subsequent requests reuse the connection.

`voice.normalize` is the legacy fixed +6 dB boost and only applies when automatic gain is disabled.

## Project vocabulary

If the project has an OCX index, dictation uses a bounded local prompt built from project paths and symbols:

```sh
ocx index build
ocx voice transcribe --file sample.wav --language en
```

The prompt improves identifiers such as `src/auth/login.ts` and `validateUser`. It is passed only to the local engine. In the end-to-end test, the English technical sentence became exact after indexing. Without an index, a bounded repository scan supplies file paths and symbol names. Add custom names with `voice.vocabulary` in the config; they are appended to the local prompt.

For Arabic, a long list of Latin paths biases small Whisper models away from the Arabic audio. Arabic therefore uses a short code-switching instruction instead: keep English technical terms, paths and acronyms in Latin script and do not translate them into Arabic. English, French and other languages keep the project-term prompt.

## Mixed scripts and technical terms

When speech contains English technical words, Whisper may output them in the surrounding script. OCX maps common technical loanwords back to Latin script before review. Built-in dictionaries cover Arabic/Persian/Urdu script, Cyrillic, Greek, Devanagari, Bengali, Hebrew, Katakana and Hangul.

```text
أستخدم تايب سكريبت ورياكت مع جيت هاب
-> أستخدم TypeScript وReact مع GitHub

использую тайпскрипт и реакт
-> использую TypeScript и React
```

The mapping is a curated dictionary, not a translation layer. It covers common code-switched nouns and verbs such as `code`, `bug`, `build`, `task`, `event`, `route`, `config`, `package`, `module`, `interface`, `callback`, `async`, CPU/GPU, pull request and OCX. The Arabic definite article is dropped before a Latin replacement (`الكود` -> `code`), while a conjunction is kept (`والكود` -> `وcode`). Ordinary prose is not translated, and `raw` keeps the engine output. Add any language or spelling with `voice.transliterations`. Disable the layer with `voice.mixedLanguage: false`. The review dialog still requires explicit approval.

```text
افتح الكود وصلح الباگ ثم اعمل بيلد مع او سي اكس
-> افتح code وصلح bug ثم اعمل build مع OCX
```

## Developer normalisation

Common split terms are normalised deterministically:

- `type script` -> `TypeScript`
- `get hub` -> `GitHub`
- `post gress` -> `PostgreSQL`
- `get checkout` -> `git checkout`
- `api` -> `API`

URLs, paths and `functionCall()` tokens are protected. The raw engine text remains available in JSON output.

## Language support

`--language` accepts `auto` or any two- or three-letter Whisper language code (`en`, `fr`, `ar`, `de`, `es`, `ja`, `zh`, ...). Common names are mapped to codes.

Current evidence:

- English and French clean speech: exact on the tested samples.
- English technical speech with a project prompt: exact.
- French technical speech with `small` and a project prompt: exact on the tested sentence.
- Arabic: functional with `base`/`small`; local cleanup repairs common errors and AI polish can improve readability, but a human-verified natural-speech corpus is still required. Arabic dialects are not claimed as supported.

## Engine manifest

| Platform | Asset | Size | SHA-256 (first 16) |
| --- | --- | --- | --- |
| win32-x64 | `whisper-bin-x64.zip` (v1.9.2) | 8,194,445 | `49dcc16de826f20b` |
| linux-x64 | `whisper-bin-ubuntu-x64.tar.gz` (v1.9.2) | 9,497,583 | `46811a3ecf584307` |

The engine is MIT-licensed. Archives are verified, listed, checked for absolute/traversal paths and link entries before extraction, extracted into a private staging directory, and checked again for symlinks. Full hashes are in `packages/ocx/src/voice/engine.ts`.

## Model and VAD manifests

| ID | Size | SHA-256 (first 16) | License |
| --- | --- | --- | --- |
| tiny | 77,691,713 | `be07e048e1e599ad` | MIT (OpenAI Whisper weights via whisper.cpp) |
| base | 147,951,465 | `60ed5bc3dd14eea8` | MIT |
| small | 487,601,967 | `1be3a9b2063867b9` | MIT |
| arabic-dialectal | 574,041,195 | `325b7dc691ac0417` | Apache-2.0 (oddadmix/JoaoZaokk fine-tune) |
| silero-v6.2.0 | 885,098 | `2aa269b785eeb53a` | MIT (Silero VAD via ggml-org) |

Full hashes are in `packages/ocx/src/voice/models.ts`, `vad.ts` and the generated SBOM. Downloads are rejected if the hash or final host does not match.

## Privacy

- No network request is made by CLI `transcribe`, `dictate` or `benchmark`.
- TUI `voice.polish: "ai"` sends only the transcript to the configured model provider after explicit opt-in. Audio stays local.
- Temporary audio is deleted after transcription unless `--keep-audio` or `voice.keepAudio` is set.
- A failed TUI transcription keeps the recording only for `/voice retry` or `/voice discard`; cleanup also removes it.
- Retained audio goes to `<data>/voice` and can be removed with `ocx voice clean`.
- Transcripts are not written to logs.
- `voice setup` and `voice vad` download verified models; AI polish uses the configured model provider.

## TUI commands

```text
/voice                         menu: start/stop, microphone, language, model, status, models, setup, speech, cleanup
/voice start                   start recording with the selected microphone and language
/voice stop                    stop, transcribe locally, review and insert
/voice retry                   retry a failed transcription
/voice discard                 delete a failed recording
/voice cancel                  discard the current recording
/voice mic                     choose one of the detected microphones
/voice model                   choose an installed model
/voice language de             set any two- or three-letter Whisper language code
/voice language Spanish        common language names are mapped to codes
/voice polish on|off           enable or disable AI transcript cleanup
/voice polish status           show the polish model and privacy state
/voice status
/voice devices
/voice setup base
/voice transcribe C:\audio\sample.wav
/voice speak "Verification completed"
/voice clean
/ocx <command> [args]          run any OCX command and show its output
/index /memory /security /verify /doctor /eval /model /config /upstream
```

`/voice start` begins recording and stops automatically at `voice.maxSeconds` (default 120 seconds); the terminal `dictate` path also enforces its `--seconds` bound. Transcription has a bounded timeout (at most 15 minutes) rather than a two-hour default. While recording, the prompt footer shows a live 16-bar microphone waveform, elapsed time, the selected microphone and the language. Run `/voice stop` or click the **■ Stop** button in the footer: the recording is transcribed locally and an editable transcript preview opens. Confirming inserts the text into the focused composer; nothing is submitted. `/voice` also opens a menu with the same actions, including microphone, language and model selection. The selected microphone and language persist in TUI plugin storage. Every two- or three-letter Whisper language code is accepted, plus `auto`; common language names are mapped to codes. The insertion uses the renderer's focused editor and does not patch the TUI composer. Update activation is intentionally blocked from `/ocx`; run `ocx update` from a terminal.

## Limitations

- English and French were verified end-to-end with real local models; Arabic was verified with a Piper-generated sample and showed expected base-model errors. Dialect accuracy is not claimed.
- Engine downloads are pinned for Windows x64 and Linux x64. macOS needs a user-provided engine in this release.
- Microphone capture was exercised on Windows with a real input device (including cleanup); other OS capture paths require platform testing.
- Piper playback requires an OS player (`ffplay`, `afplay`, `aplay`, or `paplay`). If none is found, the WAV is kept and the path is printed.
- The TUI uses explicit start/stop recording. The terminal one-shot `ocx voice dictate` still accepts `--seconds` for scripted use.
- The benchmark corpus is synthetic and small; see `docs/voice/BENCHMARK_RESULTS.md` for exact results and limits.

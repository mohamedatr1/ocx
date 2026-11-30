# Configuration

OCX configuration is independent of OpenCode. It is stored as JSONC at `<ocx config>/ocx.jsonc`.

## Paths

OCX follows the same XDG-style roots as upstream on every platform, under the `ocx` namespace:

| Purpose | Default | Override |
| --- | --- | --- |
| config | `$XDG_CONFIG_HOME/ocx` or `~/.config/ocx` | `OCX_CONFIG_DIR` |
| data | `$XDG_DATA_HOME/ocx` or `~/.local/share/ocx` | `OCX_DATA_DIR` |
| state | `$XDG_STATE_HOME/ocx` or `~/.local/state/ocx` | `OCX_STATE_DIR` |
| cache | `$XDG_CACHE_HOME/ocx` or `~/.cache/ocx` | `OCX_CACHE_DIR` |
| temp | `os.tmpdir()/ocx` | `OCX_TMP_DIR` |
| index DB | `<data>/index.db` | `OCX_INDEX_DB` |
| memory DB | `<data>/memory.db` | `OCX_MEMORY_DB` |
| main DB | `<data>/ocx.db` | `OCX_DB` |
| models | `<data>/models` | — |
| retained audio | `<data>/voice` | — |
| eval results | `<data>/eval` | — |
| backups | `<data>/backups` | — |
| audit log | `<data>/log/security.jsonl` | — |

`OCX_HOME` changes the home used to derive defaults. It never redirects global `XDG_*` variables for other applications.

### TUI accessibility

Set `OCX_TUI_ACCESSIBLE=1` (or `ACCESSIBLE=1`) before launching `ocx` for
text-only recording status: waveform bars are hidden and `/voice stop` guidance
is shown. `/ocx activity` prints audit events and workflow checkpoints as plain
text.

## Example

```jsonc
{
  "schemaVersion": 1,
  "voice": {
    "language": "auto",
    "profile": "balanced",
    "vad": true,
    "vadMinSeconds": 30,
    "normalize": false,
    "autoGain": true,
    "developerVocabulary": true,
    "mixedLanguage": true,
    "decode": "balanced",
    "transliterations": {
      "тайпскрипт": "TypeScript",
      "मेरा-शब्द": "MyTerm"
    },
    "vocabulary": ["OpenCode", "TypeScript", "PostgreSQL", "git checkout"],
    "keepAudio": false,
    "maxSeconds": 120,
    "polish": "off",
    "polishModel": { "providerID": "opencode-go", "id": "deepseek-v4.1-flash" },
    "enginePath": "C:\\Tools\\whisper.cpp\\whisper-cli.exe",
    "modelPath": "C:\\Users\\me\\.local\\share\\ocx\\models\\ggml-base.bin",
    "tts": {
      "enginePath": "C:\\Tools\\piper\\piper.exe",
      "modelPath": "C:\\Tools\\piper\\en_US-lessac-medium.onnx"
    }
  },
  "index": {
    "maxFileBytes": 1000000,
    "maxFiles": 200000,
    "maxBuildBytes": 805306368,
    "exclude": ["fixtures/**"],
    "include": []
  },
  "memory": { "enabled": false },
  "security": { "profile": "off", "audit": true, "osvOnline": false },
  "quality": { "timeoutMs": 600000, "autoFixRetries": 2 },
  "models": { "autoSwitch": false, "profiles": { "tests": ["provider/model"] } },
  "update": { "channel": "stable", "requireSignature": true },
  "eval": { "timeoutMs": 900000 }
}
```

`update.requireSignature` defaults to `true`; an unsigned update manifest is rejected. Set it to `false` only for a self-hosted channel with another trust mechanism.

Unknown keys are ignored for forward compatibility. Known keys are type-checked; an invalid value produces a configuration error with the key name. Saving preserves comments outside changed top-level keys where JSONC editing allows it.

### Voice audio

`voice.autoGain` defaults to `true`. The local Silero VAD model first checks that the recording contains speech, then OCX raises only the speech region toward a safe peak (up to +32 dB) and masks everything outside it. This is what makes a quiet laptop or headset microphone usable, and it keeps pauses and room noise out of the decoder. A recording with no detected speech returns an empty transcript instead of amplified noise. A post-transcription guard rejects implausible words-per-second or repeated decoding loops.

`voice.normalize` is the legacy fixed boost (capped at +6 dB); it only applies when automatic gain is disabled. Set `voice.autoGain: false` to keep the raw input level.

`voice.polish` is `"off"` by default. In the TUI, set it to `"ai"` (or run `/voice polish on`) to send only the transcript to the selected model for a conservative spelling, grammar and punctuation cleanup. Audio stays local. `voice.polishModel` optionally pins the cleanup model as `{ "providerID", "id", "variant"? }`; otherwise the active TUI model is used. The review dialog still opens with the corrected text, and the locally cleaned transcript is used if the model refuses, translates, times out, or loses a required technical token.

## Commands

```sh
ocx config show
ocx config get voice.language
ocx config set memory.enabled true
ocx config init
ocx config reset --yes
```

`set` parses JSON values when possible (`true`, numbers, arrays, objects); otherwise it stores a string.

## OpenCode paths (read-only)

OCX reads these only for diagnostics and explicit policy-profile integration:

- config: `~/.config/opencode` or `OPENCODE_CONFIG_DIR`; files `opencode.json(c)` and `.opencode/opencode.json(c)`;
- data: `~/.local/share/opencode`; DB `opencode.db` or channel-suffixed `opencode-<channel>.db`, or `OPENCODE_DB`;
- state: `~/.local/state/opencode`; service file `service[-channel].json`;
- cache: `~/.cache/opencode`;
- CLI/TUI settings: `<opencode config>/cli.json`, plugin list key `plugins`.

As of the isolation entrypoint, OCX launches its bundled engine with
`OCX_ISOLATED=1`: engine data, config, state, cache, sessions, service
registration and derived service port use the OCX namespace. See
`docs/OCX_ISOLATION.md`. OCX does not
migrate, overwrite or delete OpenCode files. The OpenCode paths above are used
only when OCX is explicitly running without this isolation (for diagnostics or
legacy compatibility).

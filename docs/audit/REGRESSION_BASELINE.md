# Regression baseline

## Environment

| Field | Value |
| --- | --- |
| OS | Windows 11 x64 |
| Bun | 1.4.4 |
| Node | v24.14.1 |
| Upstream | OpenCode `v2.4.1`, `6f0514052a3c859894ad01bb14cc14dda1e44b96` |
| Baseline source | `e035e1a` |
| Baseline build | `17aef38` |
| Voice engine | whisper.cpp `v1.9.2`, `whisper-cli.exe` |
| Voice model | `ggml-base` (also `ggml-small` for comparison) |
| VAD model | `ggml-silero-v6.2.0.bin` |

The baseline worktree was already being modified when this document was consolidated. Baseline numbers are from the tagged source and pre-change reports; post-change numbers are from the current applied tree.

## Baseline tests

```text
bun run check
  verify:separation  pass
  verify:repo        pass

bun test --cwd upstream/packages/ocx
  81 pass, 0 fail, 25 files

bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts
  6 pass, 0 fail, 56 expectations

TUI plugin/keymap tests
  5 pass, 0 fail

bun run --cwd upstream/packages/ocx typecheck
  pass

bun run --cwd upstream/packages/cli typecheck
  pass
```

## Baseline upstream suite

```text
Upstream CLI suite
  416 pass, 20 skip, 5 fail, 1 error
Full TUI suite
  8 environment-sensitive failures
```

Classification: askpass, background service, PTY and path-rendering differences on the Windows host. No OCX-caused failure was confirmed. These remain a release gate and are not marked as skipped.

## Baseline voice defects

1. **Long recording truncation**
   - Command pattern: `whisper-cli ... -otxt -of <base> -np -nt`
   - 34-second sample: only the first segment was written.
   - Same engine with `-osrt` or `-oj` produced all five segments.
   - Fix: use `-oj`, parse the `transcription` array, remove `-nt`.

2. **VAD latency**
   - Short sample with VAD: about 10 seconds for 7 seconds of audio.
   - Same sample without VAD: about 3 seconds.
   - Fix: auto VAD only at or above `voice.vadMinSeconds` (default 30 s).

3. **Explicit model selection**
   - `resolveModel` checked the configured path before the requested model id.
   - `--model base` could use the configured `small` model.
   - Fix: an explicit id is authoritative and never silently falls back.

## Baseline voice scores

Six-sample synthetic suite: English clean, French clean, English technical, French technical, French mixed, Arabic Piper.

| Model / prompt | WER | CER | Identifier accuracy | Latency / audio | RTF |
| --- | ---: | ---: | ---: | ---: | ---: |
| base, no prompt | 0.336 | 0.175 | 0.444 | 18.3 s / 45.5 s | 0.40 |
| small, no prompt | 0.277 | 0.129 | 0.500 | 61.0 s / 45.5 s | 1.34 |
| base, project prompt | 0.153 | 0.061 | 0.722 | 19.2 s / 45.5 s | 0.42 |
| small, project prompt | 0.103 | 0.046 | 0.833 | 63.5 s / 45.5 s | 1.40 |

The corpus is synthetic (Windows SAPI English/French, Piper Arabic) and small. It is not a substitute for a human-verified natural-speech corpus.

## Long-recording result

A 34-second sample of five repeated sentences:

| Configuration | WER | CER | Latency | Segments |
| --- | ---: | ---: | ---: | ---: |
| VAD auto at 30 s | 0 | 0 | 9.2 s | 5 |
| VAD off | 0 | 0 | 10.4 s | 5 |

This verifies the truncation fix and shows no accuracy loss from VAD on this sample.

## Project-vocabulary result

A one-file project was indexed:

```text
src/auth/login.ts
export function validateUser() { ... }
```

`ocx voice transcribe` on the English technical sample then produced:

```text
Open the file src/auth/login.ts and call validateUser before running git checkout.
```

Before the index prompt, the same audio produced `validate user` and `get checkout`. The prompt is local-only and built from the project index.

## Post-change checks

```text
bun test --cwd upstream/packages/ocx
  109 pass, 0 fail, 33 files

bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts
  6 pass, 0 fail

bun run --cwd upstream/packages/ocx typecheck
  pass

bun run --cwd upstream/packages/cli typecheck
  pass

bun run check
  verify:separation  pass
  verify:repo        pass
```

## Not tested

- Native macOS/Linux/ARM execution.
- Native ARM execution and public release publication (CI is green on Linux x64, Windows x64 and macOS Intel).
- OS-level sandbox enforcement.
- External human security/license audit.
- A human-verified natural-speech Arabic/Algerian/mixed corpus.
- Byte-for-byte reproducible builds.
- Full monorepo index completion within 30 minutes.

## Commands for reproduction

```text
bun run upstream
bun run apply
bun run --cwd upstream/packages/ocx typecheck
bun test --cwd upstream/packages/ocx
bun run --cwd upstream/packages/cli typecheck
bun test --cwd upstream/packages/cli test/ocx-tui.test.ts test/ocx-contract.test.ts
bun run check
bun run build
bun run package
```

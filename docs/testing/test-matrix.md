# Test matrix

| Area | Test file(s) | What is verified |
| --- | --- | --- |
| Paths | `packages/ocx/src/paths.test.ts` | XDG/OCX isolation, overrides, OpenCode DB channel names |
| Config | `src/config.test.ts` | defaults, validation, JSONC comment preservation, atomic save |
| Secret rules/redaction | `src/security/redact.test.ts` | values removed, structure preserved, fingerprints, placeholders |
| Secret scanning | same + CLI smoke | `.env` detection, no value in JSON, exit 1 |
| Audit log | `src/security/audit-log.test.ts` | redaction, read/clear |
| Policy profile | `src/security/profile.test.ts` | additive install, comments/unknown keys, idempotency, exact removal |
| Dependency parsing | `src/security/deps.ts` + CLI smoke | bun.lock inventory; OSV path is network-gated |
| Filesystem safety | `src/util/fs.test.ts` | containment, atomic write, safe removal |
| Ignore rules | `src/index/ignore.test.ts` | defaults, gitignore, negation, sensitive names |
| Symbols | `src/index/symbols.test.ts` | TS/Python/Go/Rust extraction, relative import resolution |
| Index | `src/index/index.test.ts` | build, skip secrets/ignored, FTS, symbols, dependencies, impact, incremental delete |
| Memory | `src/memory/store.test.ts` | CRUD, search, categories, project isolation, secret rejection, export/import, expiry |
| Quality gate | `src/quality/quality.test.ts` | detection, real pass/fail, skipped executable, timeout |
| Model scoring | `src/models/recommend.test.ts` | task weighting, profiles, disabled models, missing cost |
| Update | `src/update/service.test.ts` | manifest validation, HTTPS, hash/path safety, version compare |
| Evaluation | `src/eval/runner.test.ts` | isolated workspace, fake agent, test result, saved run, cleanup |
| Doctor | `src/diagnostics/doctor.test.ts` | structured report, full mode, no password leak |
| WAV | `src/voice/wav.test.ts` | PCM round-trip, resampling, duration, invalid input |
| Voice models | `src/voice/models.test.ts` | pinned HTTPS/hash/size/license |
| Voice engine | `src/voice/engine.test.ts` | pinned assets, platform selection |
| Agent metrics | `src/util/agent-output.test.ts` | explicit token/cost sums, no estimates |
| Code-aware | `src/voice/codeaware.test.ts` | suggestions, URL/path preservation, explicit apply |
| CLI contract | `packages/cli/test/ocx-contract.test.ts` | native commands, OCX families, update ownership, escape hatch |
| Prompt prediction | `overlay/packages/cli/src/ocx/complete/predictor.test.ts` | word completion, typo correction, next-word evidence, cycling, Unicode |
| Prompt phrases | `overlay/packages/cli/src/ocx/complete/phrases.test.ts` | cold-start next-word phrases, merging with learned history |
| Prompt ghost | `overlay/packages/cli/src/ocx/complete/ghost.test.ts` | cursor painting, acceptance/undo, extmarks, ambient next-move suggestions, placeholder clearing |
| Prompt commands | `overlay/packages/cli/src/ocx/complete/keymap.test.ts`, `suggest.test.ts`, `developer.test.ts` | key bindings, command parsing, developer prior, next-move heuristic |
| Prompt plugin wiring | `overlay/packages/cli/test/ocx-complete-tui.test.ts`, `overlay/packages/tui/test/ocx-complete*.test.tsx` | builtin registration, ghost acceptance, next-move after a completed turn, next-word chaining |

## Verified manually / live on the build host

- Real whisper.cpp engine/model download, English/French/Arabic transcription, microphone capture, cleanup and Piper speech.
- Live model list/recommend, one free-model benchmark and one real evaluation task.
- Live local HTTPS update check, stage, Windows activation and rollback.

## Still not covered on the build host

- macOS/Linux runtime execution and Unix installer.
- OS-level sandbox verification (no backend available).
- Live OSV queries.
- Independent security/license review and signed release.

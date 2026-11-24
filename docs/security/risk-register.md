# Risk register

Accepted or open risks at the 0.1.0 engineering release. Each item has an owner placeholder (maintainer), rationale and review date.

| ID | Risk | Likelihood | Impact | Mitigation / status | Review |
| --- | --- | --- | --- | --- | --- |
| R1 | Windows checkout without symlink privilege breaks web app typecheck and web asset build | high on this host | medium | CLI/OCX unaffected; release CI uses a checkout with real symlinks; documented | next release |
| R2 | Voice accuracy varies by model/dialect; Arabic base errors observed | medium | medium | real EN/FR/AR transcription and capture verified; accuracy documented; do not claim dialect support | continuous |
| R3 | macOS/Linux artifacts built but not executed; Unix installer logic only ran under Git Bash | high | high | six cross-built artifacts hashed and arch-verified; native CI execution still required | before release |
| R4 | Model metadata depends on a running OpenCode server or bundled catalog | low | low | live list verified (603 models); catalog fallback implemented and labelled | continuous |
| R5 | Index extractor is heuristic, not full AST for every language | medium | medium | confidence labels and limitations; Tree-sitter evaluation pending | future |
| R6 | No public update channel or official release key configured | high | medium | updater rejects redirects and channel mismatches, streams with a size cap, enforces same-host artifacts, and reports unsigned manifests; staging/activation/rollback verified against local HTTPS | before public updates |
| R7 | Sandbox unavailable on Windows; WSL is not a Windows sandbox | high | high | truthful statuses; no sandbox claim; recommend external VM/container | continuous |
| R8 | Permission system is not an OS sandbox | certain | high | documented in SECURITY and every security doc | continuous |
| R9 | Secret scanner false positives/negatives | medium | medium | narrow rules, trusted user allowlist, redaction, manual review; repository ignore files are not trusted | continuous |
| R10 | Upstream test suite has environment-sensitive failures on Windows | high | low | baseline classification; CI on clean runners | each sync |
| R11 | TUI composer insertion, push-to-talk and transcript editing not implemented | certain | low | fixed-duration recording and terminal preview/paste fallback; no unsupported composer hack | future |
| R12 | Evaluation sample is small and free-model runs can time out | high | low | one real `typescript-add` pass and one timeout recorded; do not generalize from small samples | before claims |
| R13 | OSV scan relies on network and advisory accuracy | medium | medium | offline default, explicit --online, reachability caveat | continuous |
| R14 | Third-party model/voice licenses may change upstream | low | medium | pinned hashes/URLs and license notes; re-audit on update | each model update |
| R15 | zod 3.25.76 memory-exhaustion advisory in optional GitLab provider | medium | medium | documented exception AV-R1; GitLab not enabled by default; re-evaluate upstream sync | next sync |
| R16 | OSV scan covers dev/desktop/site workspaces, not only shipped CLI | high | low | triage via `bun pm why`; reports separate reachable/unreachable; improve scope filtering | next release |

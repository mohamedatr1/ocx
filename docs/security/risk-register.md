# Risk register

Accepted or open risks at the `1.0.0` production release (2026-12-16). Each item has an owner placeholder (maintainer), rationale and review date. Remote-specific risks (R17–R21) are assessed in `docs/remote/SENSITIVE_SCOPES.md`, `docs/remote/NOTIFICATIONS.md`, `docs/remote/CONNECTIVITY_TESTING.md` and `REMOTE_SECURITY_AUDIT.md`.

| ID | Risk | Likelihood | Impact | Mitigation / status | Review |
| --- | --- | --- | --- | --- | --- |
| R1 | Windows checkout without symlink privilege breaks web app typecheck and web asset build | high on this host | medium | CLI/OCX unaffected; release CI uses a checkout with real symlinks; documented | next release |
| R2 | Voice accuracy varies by model/dialect; Arabic base errors observed | medium | medium | owner real-voice validation passed (2026-12-16; `docs/remote/PHYSICAL_VALIDATION.md`); formal multilingual WER/CER corpus not claimed; do not claim dialect support | continuous |
| R3 | Unix installer logic only ran under Git Bash | medium | medium | native Linux/macOS host builds and tests pass in CI; installer purge tests run on native runners | before 1.0.0 |
| R4 | Model metadata depends on a running OpenCode server or bundled catalog | low | low | live list verified (603 models); catalog fallback implemented and labelled | continuous |
| R5 | Index extractor is heuristic, not full AST for every language | medium | medium | confidence labels and limitations; Tree-sitter evaluation pending | future |
| R6 | Project-local release key; public channel assets require a published, signed manifest | high | medium | OCX updates only from its own channel; GitHub redirects restricted to HTTPS GitHub hosts; updater rejects channel mismatches, unsafe artifacts and unsigned manifests; custody/rotation/revocation documented (`docs/release-signing.md`, `docs/remote/RELEASE.md`); owner configures GitHub signing secrets and publishes signed 1.0.0 assets | publish and verify the first signed manifest on GitHub |
| R7 | Sandbox unavailable on Windows; WSL is not a Windows sandbox | high | high | production supported scope is trusted local workflows with explicit approvals; untrusted-code OS isolation is not claimed and requires external VM/container or a future sandbox backend; truthful statuses/docs | continuous |
| R8 | Permission system is not an OS sandbox | certain | high | documented in SECURITY and every security doc | continuous |
| R9 | Secret scanner false positives/negatives | medium | medium | narrow rules, trusted user allowlist, redaction, manual review; repository ignore files are not trusted | continuous |
| R10 | Upstream test suite has environment-sensitive failures on Windows | high | low | baseline classification; CI on clean runners | each sync |
| R11 | Push-to-talk is not implemented | certain | low | explicit TUI start/stop with live meter, editable review and composer insertion; terminal fixed-duration recording | future |
| R12 | Evaluation sample is small and free-model runs can time out | high | low | one real `typescript-add` pass and one timeout recorded; do not generalize from small samples | before claims |
| R13 | OSV scan relies on network and advisory accuracy | medium | medium | offline default, explicit --online, reachability caveat | continuous |
| R14 | Third-party model/voice licenses may change upstream | low | medium | pinned hashes/URLs and license notes; re-audit on update | each model update |
| R15 | zod 3.25.76 memory-exhaustion advisory in optional GitLab provider | medium | medium | documented exception AV-R1; GitLab not enabled by default; re-evaluate upstream sync | next sync |
| R16 | OSV scan covers dev/desktop/site workspaces, not only shipped CLI | high | low | triage via `bun pm why`; reports separate reachable/unreachable; improve scope filtering | next release |
| R17 | Local notifications stop if Android kills the app process; no FCM/push relay | certain | medium | delivery guarantees documented (`docs/remote/NOTIFICATIONS.md`); in-app reload restores pending approvals; generic notification text; confirmation steps and exact-connection routing | continuous |
| R18 | Plain LAN HTTP transport is unencrypted; responses unsigned | medium | medium | use Tailscale/WireGuard private route or consented OpenTunnel TLS; request signatures authenticate phone; plain-LAN risk documented (`docs/remote/SECURITY_MODEL.md`) | continuous |
| R19 | Tunnel provider hides client IPs; unauthenticated pre-body address gates shared on loopback | medium | medium | per-code pairing attempts, per-pairing polls and per-device signed budgets; high address gate; provider-level DoS is a documented residual | continuous |
| R20 | Host filesystem mode / sensitive scopes (`approvals`, `commands`) broaden blast radius | medium | high | opt-in defaults, explicit `--yes`/confirmations, pairing/doctor/device warnings, protected credential-state denylist, risk assessment (`docs/remote/SENSITIVE_SCOPES.md`); treat devices as fully trusted | continuous |
| R21 | Project-local release/signing identity has no third-party external audit | high | medium | documented key owner custody/rotation/revocation; public GitHub release secrets; no third-party audit claim | before external enterprise procurement |

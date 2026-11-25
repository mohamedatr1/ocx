# Security baseline

Date: 2026-11-25
Scope: standalone OCX 0.1.0 engineering release, upstream OpenCode `v2.4.1`.

## Trust boundaries

- User source, prompts, audio and transcripts stay local by default.
- The local whisper.cpp engine and model files are executed as local binaries.
- Model and VAD downloads come only from pinned HTTPS URLs with SHA-256 verification.
- The update manifest is HTTPS-only, strict-semver, channel- and host-matched, size-capped and optionally Ed25519-signed.
- No telemetry is sent.
- No GUI or additional network listener is introduced.

## Baseline scanner results

| Tool | Scope | Result |
| --- | --- | --- |
| OSV | 2,058 packages | 59 findings: 25 high, 29 medium, 5 low, 0 critical |
| Trivy `0.76.2` | upstream lockfile | 35 findings: 15 high, 17 medium, 3 low, 0 critical |
| Gitleaks `8.21.2` | `overlay/` and `scripts/` | 0 leaks |
| Semgrep `1.187.0` | `p/typescript` on OCX source | 0 findings |
| OCX secret scanner | repository and fixture | synthetic fixture findings only; reviewed allowlist produced 0 |
| Fuzz suite | WAV, JSONC, update manifest, language | 2,000 deterministic cases, no unexpected errors |

The OSV/Trivy findings are concentrated in `undici` and `sharp` entries used by development, desktop or site tooling. The CLI's core undici line is outside the affected ranges. Accepted risks are documented in `reports/vulnerability-findings.md`.

## Controls verified

- Path containment, symlink skipping and validated recursive deletion.
- Private permissions for databases, backups, temporary audio and transcripts.
- Temporary-directory ownership and symlink checks.
- Command execution through argv arrays, with timeouts and output caps.
- Secret redaction in human and JSON output.
- Update redirect rejection, same-host artifact enforcement and streamed size caps.
- Archive traversal/link rejection before extraction.
- Voice engine and model SHA-256 verification.
- VAD model SHA-256 verification (`ggml-silero-v6.2.0.bin`).
- Signed checksums and a signed local HTTPS update manifest.
- No automatic transcript submission.

## Voice-specific changes reviewed

- The project vocabulary prompt is built from the local index and passed only to the local engine. It is not sent to a remote service.
- The prompt includes file paths and symbol names up to a bounded character count.
- The VAD model is small and hash-pinned; redirects to non-Hugging-Face hosts are rejected.
- A failed transcription keeps the recording only until retry/discard/cleanup. It is not uploaded.
- Silence is detected locally and skips inference.
- Developer normalisation protects URLs, paths and function-call tokens from replacement.
- No transcript is submitted automatically; the user reviews and edits it.

## Open risks

1. **No OS-level sandbox.** `ocx security sandbox` reports capability only. No verified AppContainer, namespace/bubblewrap or macOS sandbox backend is implemented on this host.
2. **Project-local signing key.** The 0.1.0 artifacts are signed with a key generated for this project; it is not externally audited or published through a trusted channel.
3. **No public update channel.** A signed local HTTPS manifest was verified; no public endpoint is published.
4. **External human audit missing.** The independent agent reviews and scanner runs are not a substitute for an external security/license audit.
5. **Accepted OSV risks.** The conditional `zod` high and `minimatch` medium findings require written maintainer acceptance before v1.0.0.
6. **Cross-platform execution missing.** Five artifacts were built but not executed on their target operating systems.
7. **Natural-speech voice corpus missing.** Arabic/Algerian/mixed accuracy is not production-grade with the tested base/small models.

## Not a sandbox

The permission system and working-directory isolation are not OS-level isolation. No report or command may describe them as a secure sandbox.

## Reproduction

```text
ocx security secrets
ocx security deps --online
ocx security audit --format json
ocx security report
ocx security sandbox --verify
gitleaks detect --source overlay --no-git --redact
semgrep scan --config p/typescript --metrics off overlay/packages/ocx/src overlay/packages/cli/src/ocx
trivy fs --scanners vuln --format json upstream
bun test --cwd upstream/packages/ocx
```

No scanner proves the absence of vulnerabilities.

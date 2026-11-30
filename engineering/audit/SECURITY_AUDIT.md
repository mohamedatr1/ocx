> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# Security Audit

> **P0 remediation status (2026-11-28):** the P0 findings in this audit were
> addressed in commit `adcbf26e04`; see [`P0_REMEDIATION.md`](P0_REMEDIATION.md).
> The findings below remain the historical audit baseline.

## Scope and method

Static review of local execution, remote, egress, secrets, update, installers,
Android, configuration and tests. Safe local scans were run; no external network
scan, no exploitation of the remote shell path, no credential exposure.

- `ocx security secrets overlay scripts --json`: 205 files, 0 findings.
- `ocx doctor --full`: 21 ok, 0 warning/error, 12 info.
- `bun run license:audit --strict`: 18 allowed, 0 review/missing.
- Existing dependency report: 59 OSV findings, 0 critical; not rerun online here.

## Findings

### SEC-01 — Remote command templates can execute host shell · High · Confirmed design risk

`POST /v1/projects/:id/sessions/:sid/command` is authorized by the default
`chat` scope and forwards `name`/`text` to upstream
`/api/session/:id/command`. Upstream command templates can evaluate `!` shell
interpolation without a remote permission prompt.

- `overlay/packages/cli/src/remote/server.ts` command route and comment.
- `overlay/packages/cli/src/remote/store.ts`: default scopes include `chat`.
- `docs/security/SECURITY_HARDENING.md`: calls it an accepted risk.
- `docs/remote/SECURITY_MODEL.md`: still claims “No terminal/shell route”.
- `docs/OCX_EVOLUTION_AUDIT.md`: calls it a release blocker.

Exploitation requires a paired device with `chat` and a command template
containing shell interpolation. The path was not executed in this audit to avoid
running host shell commands. Treat as P0 before any production claim.

Recommended mitigation: separate `commands` capability, default deny, explicit
host approval per invocation, resolve/inspect template shell segments, audit and
negative tests for interpolation, cross-project and approval bypass.

### SEC-02 — Release artifact evidence not bound to source · Medium/High

Current host binary reports build `dev-usage` and hashes to `0052f80a...`.
`artifacts/SHA256SUMS` lists `e75b3a92...`; `release-manifest.json` says build
`2d5d376`, while HEAD is `913ae17`. Release metadata is stale and cannot prove
the shipped binary came from the audited tree.

Recommendation: rebuild from the audited commit, regenerate all checksums,
manifest and SBOM, add a verification test that compares manifest commit/hash to
the executable's identity, and retain CI logs.

### SEC-03 — Egress redaction fails open for some content · Medium

`overlay/packages/core/src/plugin/ocx-egress.ts`:

- non-textual bodies are returned unchanged;
- body-signed requests (AWS/GCP content hash, multipart) are returned unchanged;
- compressed textual bodies throw rather than silently pass (good), but callers
  may fall back;
- the core rule set is narrower than the canonical scanner rules.

This is a last-mile control, not a secret boundary. Document the exclusions and
add tests for multipart/compressed/body-signed requests; fail closed where the
provider contract allows.

### SEC-04 — Remote host-wide filesystem exposure · Medium · Opt-in

`filesystem=host` permits `fs.read` over every enumerated disk and creation of
arbitrary folders; session creation can target any realpath-contained host
directory. This is explicit consent but a broad confidentiality boundary. Add a
visible policy summary, per-root allowlist, and file-content secret handling for
remote previews.

### SEC-05 — Remote command audit/rate limits are in-memory · Low

Rate limiters and nonce cache reset on restart; pairing and request limits are
not durable. Remote device revocation and request signing remain effective, but
a restart resets anti-flood state. Document and consider persistence for exposed
tunnels.

### SEC-06 — Update trust is project-local · Informational/Release gate

Ed25519 signatures and SHA-256 are implemented and strict, but the key is
project-local with no public revocation/trust channel. Do not claim independent
release trust.

## Verified positives

- ECDSA P-256 request signing, ±120 s timestamps, nonce replay rejection.
- Single-use 12-character pairing codes, server proof, loopback admin token.
- Scoped routes/capabilities; approvals not granted by default.
- Path containment, symlink rejection in index/preview, bounded bodies/files/
  streams, atomic device/config writes.
- Argv-only quality commands with minimal environment and timeouts.
- Secret findings print rule/location/fingerprint, never values.
- Update manifest HTTPS, redirect rejection, size/hash validation and rollback.

## Not tested

- Live dependency/OSV scan and triage on the current lockfile.
- Remote shell exploitation or a full penetration test.
- Android physical-device/Keystore/biometric behavior.
- Multi-user host, malicious local process, compromised tunnel operator.
- Network fuzzing of the companion API.

**Verdict:** strong defensive engineering in crypto/scoping/local execution, but
the remote command path is a confirmed high-risk design flaw and release evidence
is stale. OCX must not be described as secure or production-ready yet.

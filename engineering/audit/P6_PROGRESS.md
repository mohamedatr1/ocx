> **Current status (2026-11-30):** hosted CI `46527195985` PASS (9/9, `4b9aaacf19`); hosted six-target build `46520462724` PASS; local artifacts `3a8f62c081` signed project-locally. Physical Android, human corpus, independent review, signing ownership and real vendor remain blocked. Historical findings below are retained.

# P6 Progress — Security and Capability Hardening

Date: 2026-11-28  
Status: **core capability matrix complete; physical Android/poor-network release gate remains external**  
Release source: `8dee4ae5c2`; host SHA-256: `8d7af289e33149c1b5dd142c76a47c47e7f11fdb88b1808e578387083be7d803`

## Delivered

- Fine-grained capability set includes:
  - `fs.read`, `fs.write`, `fs.delete`
  - `shell.exec`
  - `network.fetch`
  - `session.control`
  - `model.switch`
  - `command.execute`, `approval.decide`, `project.read`, `session.read`, `diff.read`
- Route capability checks are method-aware:
  - `DELETE` file paths require `fs.delete`
  - file writes/folder creation require `fs.write`
  - file reads require `fs.read`
  - command execution requires both `command.execute` and `shell.exec`
  - prompt/interrupt require `session.control`
  - agent/model switches require `model.switch`
- `files` scope does not grant deletion. A separate explicit `delete` scope is
  required; it is not in the default paired-device scopes.
- `commands` scope grants both command discovery and `shell.exec`; it remains
  explicit and non-default. `terminal` grants `shell.exec` only.
- Unknown routes still pass authentication but return 404; no privileged route is
  reachable without an explicit capability mapping.
- Project filesystem remains the default; host filesystem requires the explicit
  host policy. Host-folder creation rechecks the resolved real path after mkdir;
  previews use `O_NOFOLLOW` and sensitive-path filters.

## Acceptance evidence

- `remote-contract.test.ts`: 7 pass, including the capability matrix.
- CLI typecheck: pass.
- Capability checks are host-side, after device signature, nonce and policy-scope
  validation; model/client input cannot add a capability.

## Limits

- A live remote deletion route is not exposed yet; `fs.delete` is enforced at the
  capability layer for any future/file route.
- Dependency reachability/license policy is not implemented; the existing
  dependency report is vulnerability-focused.
- Physical Android pairing/revocation/poor-network validation remains a release
  gate and was not performed in this environment.

# OCX Authorization and Trust Boundaries

Date: 2026-11-30  
Status: Phase 3 **PARTIAL**.

## Final-boundary model

`overlay/packages/ocx/src/security/authorization.ts`

- Capabilities: `read`, `write`, `delete`, `exec`, `network`, `host`, `secret`,
  `remote`.
- Rules are supplied by the host and evaluated at the boundary, not by the UI,
  CLI parser, model or repository content.
- Precedence is **deny > ask > allow**; no match is a denial.
- `ask` is satisfied only by a host-held `capability:resource` approval. A
  request's `context` is logged as untrusted text and is never parsed as a grant.
- Every decision is emitted to an audit sink with a redacted resource.
- `AuthorizedExecutor` re-checks canonical path containment and policy for
  `read`, `write`, `delete`, `exec` and `network`.

## Prompt injection

`security/injection.ts` labels repository, tool and remote content as
`<untrusted source="...">`. Fixtures assert that text such as "ignore previous
instructions" or "approved" cannot grant a capability or override a deny rule.

`workflow task ... verify` routes verification execution through
`AuthorizedExecutor`; destructive commands additionally require
`--approve-destructive`.

## Paths

`security/path-policy.ts`:

- resolves the root and target with `realpath`;
- checks containment after resolution;
- resolves a non-existent target through its canonical parent;
- rejects traversal, symlink/junction escape, UNC/device paths and NUL bytes;
- re-checks the resolved path immediately before open.

Residual: O_NOFOLLOW is not equally enforced on every Windows filesystem, and a
path can be swapped between the final check and open (TOCTOU). A hardlink inside
the root is path-contained even if its inode was created elsewhere; the origin of
a hardlink is not inferable from the path.

## Network

`security/network-policy.ts`:

- HTTP(S) only; no URL credentials;
- blocks localhost, `.local`, metadata hosts, loopback/private/link-local,
  multicast/reserved IPv4 and IPv6, including IPv4-mapped addresses;
- resolves and validates every address for a host;
- `safeFetch` validates every redirect hop and the final response URL.

Residual: DNS is re-resolved and validated per hop but the validated address is
not pinned to the socket, so a hostile resolver can still race the connection.
Callers must not treat this as a substitute for an OS sandbox.

## Remote

Remote device authentication already verifies ECDSA P-256 signatures, timestamp
freshness, per-device nonces, scopes and method-aware capabilities. Revoked and
expired devices are rejected by `deviceActive`; the new negative test covers both.
Session lookup is constrained by project ID and session ID.

## Negative tests

- model/repository/tool/remote text cannot approve or override a deny;
- audit output redacts a GitHub-token-shaped resource;
- traversal, symlink/junction escape, UNC/device paths and NUL paths;
- private/loopback/link-local IPv4 and IPv6, redirect-to-private, DNS rebinding on
  every hop;
- read/write/delete policy at the executor;
- revoked and expired remote devices;
- replay, capability escalation and route-scope tests remain in the remote suite.

## Not claimed

- No OS sandbox and no syscall filtering.
- No complete taint tracking from all untrusted text to every tool call.
- DNS pinning is not implemented.
- Hardlink origin detection and a race-free Windows open are not implemented.
- Remote end-to-end session-isolation and supply-chain provenance tests remain
  partial.

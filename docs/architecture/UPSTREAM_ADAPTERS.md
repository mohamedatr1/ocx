# Upstream adapters and ownership — Historical Baseline

> **Historical Baseline — early overlay boundary map, not the current 1.0.0 patch map.** The patch ids below are the original boundary snapshot; several patches (for example 0028–0031) were added later. Authoritative current patch ownership: [docs/upstream/local-patches.md](../upstream/local-patches.md) (31 patches). Current release: [RELEASE_READINESS.md](../../RELEASE_READINESS.md).

OCX touches OpenCode only through the following boundaries. Each adapter has a
contract test or a runtime smoke check; every upstream file change must also be
listed in `docs/upstream/local-patches.md` with an owner and removal condition.

| Boundary | OCX location | Upstream surface | Guard |
| --- | --- | --- | --- |
| Command registration | `overlay/packages/cli/src/commands/ocx.ts`, patches 0004/0005/0009 | command tree and handler registry | `ocx-contract.test.ts`, `ocx --version`, command help smoke |
| TUI plugin/host commands | `overlay/packages/cli/src/ocx/tui.tsx`, patch 0006/0010 | TUI plugin provider | TUI command tests and PTY smoke |
| Prompt completion | `overlay/packages/cli/src/ocx/complete`, `overlay/packages/tui` | composer plugin hooks | completion TUI tests |
| Model catalog | `overlay/packages/ocx/src/models`, patch 0008 | `models.dev` snapshot | model fallback tests and `ocx model list` |
| Session/event stream | `overlay/packages/cli/src/remote` | `/api/event`, session routes | remote contract and live integration tests |
| Provider egress | `overlay/packages/core/src/plugin/ocx-egress.ts`, patch 0011 | provider HTTP/WebSocket hooks | core egress tests |
| Remote protocol | `docs/remote/protocol-v1.json` | `/v1` companion API | `remote-contract.test.ts` |
| Android DTOs | `remote/android/.../data` | protocol v1 JSON | protocol/contract tests; Android remains a manual mirror |
| Packaging | `scripts/`, patch 0001-0003 | build scripts and package metadata | host build and signed artifact verification |

## Compatibility policy

- Supported upstream policy is the pinned commit in `upstream.lock` plus
  additive changes documented in `docs/upstream/synchronization-policy.md`.
- An upstream sync is invalid until the overlay applies cleanly, the patch
  ownership check passes, the remote contract passes and the host build runs.
- Android consumes the protocol fixture conceptually; DTO generation is not yet
  automated. A protocol change requires the fixture, docs and Android mirror in
  the same change.
- No adapter may silently fall back to an unauthenticated or unscoped path.

## Related decisions

See `docs/adr/0001-overlay-upstream-boundary.md`,
`docs/adr/0002-remote-protocol-v1.md`,
`docs/adr/0003-provider-egress-and-trust.md` and
`docs/adr/0004-release-trust.md`.

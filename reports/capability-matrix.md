> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Route capability matrix evidence

Build: `bd800e649b`  
Implementation: `overlay/packages/cli/src/remote/capabilities.ts`

The companion maps effective device scopes to explicit capabilities and checks
them server-side before any route handler runs.

| Capability | Route examples |
| --- | --- |
| `project.read` | `/v1/projects`, `/v1/me` |
| `session.read` | session list/get, events, agents/models listing |
| `session.control` | prompt, interrupt, command |
| `fs.read` | project/host file and directory reads |
| `fs.write` | host folder creation |
| `diff.read` | session/working-tree diff, Git status |
| `approval.decide` | forms/permissions/approvals |
| `model.switch` | agent/model switch |
| `shell.exec`, `fs.delete`, `network.fetch` | defined, no public route in this release |

Verification:
- `remote-contract.test.ts`: 3 pass, 33 assertions.
- Live remote integration: 1 pass, 46 assertions.
- Missing capability returns 403 before the handler.
- Empty scope set yields no capabilities.

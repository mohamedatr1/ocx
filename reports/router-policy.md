> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Explicit router policy evidence

Build: `6f2e34f6ed`

`ocx model route --task debugging --apply --json` wrote a validated policy:

```json
{
  "providerID": "openrouter",
  "id": "x-ai/grok-4.20",
  "task": "debugging",
  "appliedAt": "2026-11-27T19:46:21.041Z"
}
```

The core `experimental.model.resolve` hook applies this policy only to primary
requests. `model route --clear` removes it. This is an explicit override path;
`models.autoSwitch`, automatic task classification and the quality gate before
changing defaults remain open.

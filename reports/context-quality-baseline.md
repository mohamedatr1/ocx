> **Historical record — OCX 0.1.0.** Retained 0.1.0 development evidence; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Packed vs full context baseline

Fixture: 10 representative engineering files (auth, sessions, billing, index,
router, security, voice, memory, workflow, test). Index build: 10 files.

Full context: 454 estimated tokens (chars/4).
Packed budget: 80 tokens.

| Engineering task | Required file | In packed context | Packed tokens |
| --- | --- | --- | ---: |
| login | src/auth.ts | yes | 64 |
| createSession | src/session.ts | yes | 43 |
| chargeInvoice | src/billing.ts | yes | 39 |
| buildIndex | src/indexer.ts | yes | 43 |
| routeTask | src/router.ts | yes | 41 |
| redactSecrets | src/security.ts | yes | 38 |
| transcribe | src/voice.ts | yes | 42 |
| proposeMemory | src/memory.ts | yes | 42 |
| startWorkflow | src/workflow.ts | yes | 45 |
| login test | test/auth.test.ts | no | 0 |

Coverage: **9/10** required files present in packed context.
Packed/full ratio: **0.18** (80/454).

## Limitations

This benchmark measures retrieval/context sufficiency, not model answer quality.
Token counts are chars/4 estimates, not provider tokenizer counts. The one
miss is a test-file query where the source file ranks above the test file.

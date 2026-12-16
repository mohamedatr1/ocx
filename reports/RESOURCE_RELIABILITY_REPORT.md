> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Resource reliability report

Date: 2026-11-28

## Lifecycle

- Index full rebuilds use temporary DB + validation + one-generation rollback.
- Incremental updates use WAL.
- Memory journal is confined to the temporary DB transaction.
- Acceptance scripts close DBs and clean temporary fixtures.
- TUI activity avoids audit payload retention.

## Tests

- Activation recovery: 3 pass.
- Cancellation: workflow runner cancellation.
- Index tests: 21 pass; full OCX 204.
- No forced process-kill/disk-full injection.

## Risks

- Long-lived concurrent readers can block Windows rename activation; failure is
  reported and previous is restored, but no reader lock service exists.
- `.previous` doubles temporary disk usage.
- No hard memory cap; peak remains ~1.0 GiB on the large fixture.
- Android/voice external resources not validated.

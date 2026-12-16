> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../../docs/remote/END_TO_END_GUIDE.md).

> **Current status (2026-11-30):** INTERNAL VALIDATION READY; artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests. External gates remain blocked. See `docs/engineering/OCX_FINAL_REVIEW.md`.

# Blocked external gates

Recorded 2026-11-27 against source tracker 64/69 and host build `dbf694de24`.
These gates cannot be completed from this repository/host without external
resources. They are not marked complete.

| Gate | Evidence available | Exact blocker | Unblock criterion |
| --- | --- | --- | --- |
| Hosted CI execution evidence | CI workflow definitions and local current-tree acceptance | None; run passed | **PASS** (`46527195985`; release build `46520462724`) |
| Human-verified multilingual voice corpus | Synthetic TTS references and benchmark code | No human recordings or speech reviewer | Record and license a natural English/French/Algerian Arabic/code-switch corpus; independent speech review |
| Complete accessibility/Android UX validation | Screenshots, protocol tests, emulator flow | No accessibility audit or physical-device reviewer | Physical-device/accessibility review against the documented checklist |
| Physical-device/cellular validation | Emulator pairing/recovery/revocation/re-pair | No physical phone, cellular SIM, or working accelerated emulator | Run the matrix on at least one physical device and one cellular network |
| Independent security/speech review and public trust channel | Threat model, tests, project-local signing key | No independent reviewer, public key owner, or revocation service | External review report; published key/revocation/rotation ownership and trademark checks |

## Engineering status

All four code tasks are implemented: model-priced context accounting,
packed-vs-full context measurement, AST call/test indexing, and changed-path
incremental refresh with cancellation. The context baseline measures retrieval
sufficiency (9/10 required files retained), not model-answer quality; exact
provider tokenizers remain unmeasured.


> **Status note (2026-11-30):** Historical gate record retained; current host build is `251b3d9a40`. Physical Android, human corpus, independent review, signing ownership and real vendor remain open; hosted CI is green.


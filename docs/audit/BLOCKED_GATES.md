# Blocked external gates

These gates cannot be completed from this repository/host without external
resources. They are not marked complete.

| Gate | Evidence available | Exact blocker | Unblock criterion |
| --- | --- | --- | --- |
| Hosted CI execution evidence | CI workflow definitions and local clean-worktree acceptance | No GitHub runner/credentials in this environment | Push/trigger the workflow and retain the run URL/logs |
| Human-verified multilingual voice corpus | Synthetic TTS references and benchmark code | No human recordings or speech reviewer | Record and license a natural English/French/Algerian Arabic/code-switch corpus; independent speech review |
| Complete accessibility/Android UX validation | Screenshots, protocol tests, emulator flow | No accessibility audit or physical-device reviewer | Physical-device/accessibility review against the documented checklist |
| Physical-device/cellular validation | Emulator pairing/recovery/revocation/re-pair | No physical phone, cellular SIM, or working accelerated emulator | Run the matrix on at least one physical device and one cellular network |
| Independent security/speech review and public trust channel | Threat model, tests, project-local signing key | No independent reviewer, public key owner, or revocation service | External review report; published key/revocation/rotation ownership and trademark checks |

## Engineering work still open

The remaining code tasks are exact token/cost accounting, a real-task
full-context quality comparison, AST/call/test indexing, and complete bounded
incremental indexing. They are not external gates and were not marked complete.

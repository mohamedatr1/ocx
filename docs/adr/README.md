# Architecture decision records

| ADR | Decision |
| --- | --- |
| [0001](0001-overlay-upstream-boundary.md) | Keep upstream OpenCode pinned and keep OCX runtime changes in reviewed overlay patches. |
| [0002](0002-remote-protocol-v1.md) | Version the remote contract and test documented routes against the server capability map. |
| [0003](0003-provider-egress-and-trust.md) | Treat provider egress as a security boundary: redact known credentials and label untrusted context. |
| [0004](0004-release-trust.md) | Use project-local signing keys with explicit rotation and revocation, never an implied public trust anchor. |

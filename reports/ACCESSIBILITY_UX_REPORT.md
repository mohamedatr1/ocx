> **Historical record — pre-1.0 development evidence.** Retained engineering/audit evidence from the 0.1.0 / 1.0.0-rc.1 cycle; not current 1.0.0 results. Current release evidence: [RELEASE_READINESS.md](../RELEASE_READINESS.md) and [docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md](../docs/engineering/OCX_PRODUCTION_ACCEPTANCE.md).

# Accessibility and UX report

Date: 2026-11-28

## Implemented

- `Ctrl+K`/`Ctrl+P` command palette.
- Ghost completion with `Tab`/`Right`; `Escape` dismisses.
- `/voice stop` keyboard path.
- `OCX_TUI_ACCESSIBLE=1` hides waveform bars and renders text-only recording
  status.
- `/ocx activity` plain-text audit/workflow timeline with empty-state recovery.
- Failed TUI commands show `/ocx doctor` recovery hint.
- Activity projection excludes arbitrary audit payloads.

## Verified

- TUI tests: **4 pass / 0 fail**, including accessible help, activity projection
  and command registration.
- Manual TUI output reviewed for terminal rendering; no independent accessibility
  audit exists.
- Android has unit/screenshot/protocol tests but no physical accessibility review.

## Gaps

- No screen-reader certification; semantic renderables are limited by the
  terminal/TUI stack.
- No independent contrast, focus, resize or screen-reader review.
- Responsive Android layouts and physical-device UX are unverified.
- No TUI token/context dashboard.

These are external or product-review gaps, not claims of compliance.

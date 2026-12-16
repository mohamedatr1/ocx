> **Current release note (2026-12-16):** OCX `1.0.0` / OCX Remote `1.0.0` is a production release within its documented supported scope. This file is a historical evidence/design record from the 1.0.0-rc.1 cycle unless stated otherwise; current status and evidence are in [`RELEASE_READINESS.md`](../RELEASE_READINESS.md) and [`docs/remote/END_TO_END_GUIDE.md`](../docs/remote/END_TO_END_GUIDE.md).

> **Historical pre-overlay phase snapshot.** Current authoritative status: artifact `251b3d9a40`, exact acceptance `251b3d9a40`, 270 OCX tests, INTERNAL VALIDATION READY. See `docs/engineering/OCX_PHASE_0_14_EVIDENCE.md` and `reports/FINAL_REPORT.md`.

# OCX Phase 8 — TUI and Branding Start

- Date: 2026-11-28
- Status: **DONE (branding/UX stability scope); full TUI redesign removed from the plan**
- Historical phase build: `414e9610c8`; measurements may predate later fixes
- Design target: [`docs/ux/TUI_DESIGN_SYSTEM.md`](ux/TUI_DESIGN_SYSTEM.md)

## Landed

| Surface | Change | Evidence |
| --- | --- | --- |
| Terminal title | `OCX` for OCX mode; `OpenCode` under `OCX_NATIVE=1` | patch 0017 |
| Exit/continue hint | `ocx` for OCX mode; `opencode` under `OCX_NATIVE=1` | patch 0017 |
| Splash mark | OCX wordmark; upstream mark under native mode | patch 0016 |
| Palette | default dark neutral surfaces/text + lime focus | patch 0018 |
| Completion dismissal | `Escape` dismisses a visible suggestion without editing the draft | keymap/options tests |
| Command palette | `Ctrl+K` alias added while preserving `Ctrl+P` | patch 0019, palette/TUI tests |
| Native TUI plugins | suppressed under `OCX_NATIVE=1`; `/pair` restored | TUI plugin guard |
| Help identity | corrected `OCX - OpenCode eXtended...` | patch 0004 |


## Scope decision

The full TUI workspace redesign is removed from the execution plan. OCX retains
the stable upstream TUI with OCX branding, palette, native-mode restoration and
keyboard/completion behavior. No parallel TUI is maintained.

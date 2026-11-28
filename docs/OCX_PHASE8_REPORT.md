# OCX Phase 8 — TUI and Branding Start

- Date: 2026-11-28
- Status: **DONE (branding/UX stability scope); full TUI redesign removed from the plan**
- Host build: `0ee84aa259` (SHA-256 `2e3990d012b27398a30eadce1bfcf0dfb2ddceefbfe2500265ae909feef4eb2b`); phase measurements may predate the post-RC index fix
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

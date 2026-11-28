# OCX Phase 8 — TUI and Branding Start

- Date: 2026-11-28
- Status: **IN PROGRESS**
- Host build: pending the next build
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

## Parallel workspace preview

`ocx tui --next` now launches a real OpenTUI workspace shell with a
single-column Claude Code-style transcript, welcome header, status row,
composer, footer and Ctrl+K command-palette preview.
It is feature-flagged and remains behind the stable `ocx` TUI. See
[`TUI_NEXT.md`](ux/TUI_NEXT.md).

## Not yet implemented

- Full target palette/layout/sidebar/diff viewer.
- Completion dismissal and semantic accessibility.
- Resize/font-scale/TalkBack validation.
- Android icon/theme reconciliation.
- Real TUI screenshots/visual regression suite.

## Next Phase 8 slices

1. Add completion dismissal/custom-binding tests and `Right` opt-in behavior.
2. Implement the target palette and responsive layout without removing command compatibility.
3. Add keyboard/focus/approval/diff tests against the real TUI renderer.
4. Reconcile Android icon, theme and docs.

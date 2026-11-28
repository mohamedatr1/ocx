# OCX TUI Next — Parallel Workspace

## Status

Feature-flagged preview: `ocx tui --next`.

The stable `ocx` TUI remains the default. The preview is deliberately not a
replacement yet: it has no session streaming, approvals, diff viewer or
completion integration.

## Implemented

- `ocx tui --next` launcher and `Ctrl+C`/`Escape` handling.
- `Ctrl+K` overlay command palette preview.
- OCX palette and workspace hierarchy:
  - brand/status header;
  - project/session/context rail;
  - main milestone panel;
  - keyboard/status footer.
- Real OpenTUI renderer; not a static mock or web page.
- Works in an alternate terminal screen.

## Roadmap to default

1. Connect the existing server/session data and stream transcript/tool cards.
2. Add composer, prompt history, completion and voice review.
3. Add approvals/questions/forms.
4. Add contextual diff/file/review workspace.
5. Add accessibility, resize and visual-regression tests.
6. Run parity suite against `ocx`; switch default only after all pass.

# OCX TUI Design System — Phase 0

- Status: reference specification only; **full TUI redesign is not planned**
- Audit basis: `overlay/packages/cli/src/ocx/*`, `overlay/packages/tui/test/*`,
  `ANDROID_UX_REVIEW.md`, `docs/feature-matrix.md`
- Related audit: [`docs/OCX_EVOLUTION_AUDIT.md`](../OCX_EVOLUTION_AUDIT.md)

## 1. Identity

- Product: OCX — Independent AI Engineering Environment.
- Tagline: Build with intelligence.
- Mark: restrained geometric X; no robot/brain imagery.
- Voice: precise, calm, evidence-first.

### Palette

| Token | Value | Use |
| --- | --- | --- |
| background | `#12110F` | canvas |
| surface | `#1A1917` | panels/composer |
| surfaceElevated | `#22211F` | dialogs/selected rows |
| text | `#F0EFEB` | primary |
| textMuted | `#93918B` | secondary |
| accent | `#D8FF3E` | focus/action |
| success | restrained green | verified/pass |
| warning | restrained amber | degraded/attention |
| danger | restrained red | failure/destructive |

No neon overload, gradients, rainbow status colors, ornamental borders or
decorative animation. Use reduction/motion preference and terminal color
fallbacks.

## 2. Workspace layout

```
┌ optional sidebar ┬ main task/conversation ──────────────┐
│ projects/sessions │ task state, messages, tool cards      │
│ context/tokens    │ diff/evidence/approval when needed    │
├───────────────────┴───────────────────────────────────────┤
│ input / voice / completion / status                        │
└────────────────────────────────────────────────────────────┘
```

Requirements:

- Sidebar collapsible and hidden by default on narrow terminals.
- Main area remains usable without optional panels.
- Contextual status shows model, context source, tokens/cost, verification and
  active approvals.
- Bottom composer supports ghost completion, voice state and key hints.
- Diff viewer and approval dialogs are contextual, not modal-by-default.
- Responsive layouts for 80×24, 120×40, wide and short terminals.
- No large ASCII banner in the everyday workspace; splash is optional.

## 3. Keyboard contract

| key | action |
| --- | --- |
| Ctrl+K | command palette |
| @ | file/symbol search |
| / | command shortcuts |
| Esc | cancel/close/deny with explicit state |
| Enter | submit only when not composing multiline |
| Shift+Enter | newline |
| Tab | completion accept **only when visible and explicitly hinted** |
| Right | cursor movement by default; acceptance must be opt-in or confirmed |
| Ctrl+C | cancel current action, not silently kill session |
| ? | contextual help |

All bindings configurable; focus states visible; no hidden traps. Completion
must have a dismiss key and an accessible alternative to buffer painting.
`Right` acceptance cannot be a default that causes accidental edits.

## 4. Accessibility

- Semantic/assistive announcement for approval/status changes where terminal
  capabilities permit.
- No color-only status; include text/icon labels.
- Minimum contrast for normal text; documented fallbacks.
- Reduced motion mode.
- Screen-reader-safe alternative for ghost completion (announce candidate,
  accept/dismiss commands).
- Keyboard-only access to voice start/stop/retry/discard; no mouse-only stop.

## 5. Current state

- Branding, title, help identity, palette and `Ctrl+K`/`Ctrl+P` are in place.
- Ghost completion has `Tab`/`Right` acceptance and `Escape` dismissal; it is
  end-of-draft scoped.
- `/voice stop` is keyboard-accessible; `OCX_TUI_ACCESSIBLE=1` hides waveform
  bars and keeps recording status textual.
- `/ocx activity` provides a plain-text audit/workflow timeline; failed commands
  point to `/ocx doctor`.
- Remaining gaps: ghost text is still painted to the renderer buffer rather than
  a semantic renderable; no push-to-talk binding; no independent accessibility
  audit, responsive Android review, or TUI token/context dashboard.

## 6. Reference gates (not planned)

- Real TUI tests for layout, key flows, resize, focus, approval/diff.
- Contrast/fallback validation.
- Completion accept/dismiss/accessibility tests.
- Branding tests for title, help, logo and package metadata.
- No mock screenshots; tests must exercise the real terminal renderer.

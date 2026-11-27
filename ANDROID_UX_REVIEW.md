# OCX Remote Android UX review

Date: 2026-11-27  
Design direction: OCX terminal desk, not a generic AI chat app

## 1. Design system

The first Android pass used the suggested `#D8FF3E` accent. It read as a
generic neon AI product and was rejected. The redesign follows the working
surface of OCX/OpenCode instead:

| Token | Dark | Light |
| --- | --- | --- |
| Page | `#0D0D0E` | `#F1EEE6` |
| Surface | `#141416` | `#FAF8F2` |
| Border | `#2B2B2F` | `#D2CCC0` |
| Primary text | `#ECE9E2` | `#1A1917` |
| Secondary text | `#8D8A80` | `#6F6A61` |
| Signal | copper `#DDA06B` | burnt copper `#9C5224` |
| Success | steel `#9BB4C4` | `#4F7185` |
| Warning | amber `#E0B35C` | amber/brown |
| Error | terracotta `#D97366` | `#A53D32` |

No green, purple, gradient, glow or neon accent remains. Colour is used for
state and a single signal, not decoration.

Typography:

- IBM Plex Mono end to end: display, body, labels, status, paths and code.
- Tight display tracking, uppercase micro-labels, bracketed commands, no
  oversized marketing copy.
- Tool output uses a true monospace panel, not a rounded chat bubble.
- The UI is intentionally a terminal-derived product surface, not a Material
  dashboard with a dark theme.

Shape and density:

- 2–4 dp corners, 1 px rules, no soft floating cards.
- Lists are separated by hairline rules instead of stacked rounded cards.
- Primary actions are bracketed copper command rows, not saturated fills or
  pill buttons.
- Touch targets meet or exceed 44 dp for primary actions; secondary icon
  actions are 40–48 dp.

Navigation:

- Five top-level destinations: `[HOME]`, `[PROJECTS]`, `[SESSIONS]`,
  `[ACTIVITY]`, `[CONFIG]`.
- Custom text-only bottom bar with a top rule and bracketed mono labels; no
  Material pill indicator or icon-heavy tab bar.
- Detail screens hide the bottom bar to maximize transcript/code area.

## 2. Screen review

### Onboarding

- Editorial terminal layout: OCX wordmark, `REMOTE CONTROL / LOCAL EXECUTION`,
  concise promise.
- Architecture is a bordered session-plane panel with HOST / ROUTE / PHONE /
  BOUNDARY, not a marketing illustration.
- Numbered security rules use accent only for the index.
- Primary action is a bracketed terminal command (`> PAIR A COMPUTER`); the
  command hint is monospace.
- No fake connection/test screen and no demo project.

### Pairing

- Scan-first chooser with a secondary manual fallback.
- Camera view uses copper scan corners and a restrained overlay.
- Approval step explicitly says to check the computer.
- Failure states are plain, actionable and explain expiry/identity mismatch.
- The scanner now surfaces parse/validation/camera errors below the frame and
  offers manual entry; it no longer silently ignores a scanned code.
- System back closes the scanner/file preview or returns through navigation
  instead of leaving the whole app.
- Manual entry includes address, code and optional fingerprint; no password
  fields.

### Home

- Host name is the page title, with `OCX REMOTE / LOCAL HOST` above it.
- Connection state, upstream version and last sync are a compact status strip.
- Attention is a review queue with a warning rule, not a celebratory card.
- Sessions and projects are type-led index rows with timestamps, markers,
  paths and status abbreviations (`RUN`, `OK`, `ERR`, `IDLE`).
- Activity is a single log entry point; no fake charts or greeting copy.

### Chat

- Transcript uses a left gutter (`YOU`, `OCX`, time), not alternating chat
  bubbles or avatars.
- Assistant output is Markdown with real code blocks, tool rows and a reasoning
  disclosure only when the host exposes reasoning.
- Tool rows show name, status, target and expandable input/output.
- Permission requests appear as a queue with a warning rule; every accept path
  requires explicit confirmation.
- Delivery state is visible under the user prompt (`SENDING`, `ACCEPTED`,
  `UNCONFIRMED / CHECK SESSION`), satisfying the no-silent-resend rule.
- Composer is a bordered command line with a `>` prefix, mono agent/model
  context, voice input, and a square send/stop control. Typing `/` opens a
  filtered command sheet with icons; it mixes local navigation/actions with
  the host's registered OpenCode commands. There is no decorative gradient or
  oversized chat input.
- Host questions arrive as structured question cards with string, number,
  boolean, choice, multiselect and conditional fields.

### Files, diff, activity, settings

- File browser is a path-led index with directory/file icons and a
  line-numbered code viewer.
- Diff is an expandable unified patch with status/additions/deletions; no fake
  review metadata.
- Activity is a chronological event rail and states that events before the
  current app connection are not replayed.
- Settings uses lists and rules; device identity, scopes and revocation command
  are visible. Notifications are generic and local-only.

## 3. Screenshots

Rendered from the real Compose screens through Robolectric native graphics.
Fixture data is used for the home/chat state because no physical device or
emulator is available; it is not runtime evidence of a session.

![Onboarding](docs/remote/screenshots/onboarding.png)

![Home](docs/remote/screenshots/home.png)

![Chat](docs/remote/screenshots/chat.png)

![Empty chat with command palette and prompt templates](docs/remote/screenshots/chat-empty.png)

![Host question card](docs/remote/screenshots/chat-question.png)

![Searchable model picker](docs/remote/screenshots/session-config.png)

![Searchable agent picker](docs/remote/screenshots/agent-config.png)

The onboarding screenshot is a non-fixture screen. Home and chat use explicitly
labelled review fixtures.

## 4. Issues found and fixed in review

- Default text inherited black because onboarding lived outside a `Surface`;
  fixed at theme level and re-rendered.
- A neon green/purple-adjacent palette read as generic AI; the final pass
  replaces it with a forced-dark Vercel/Geist system: black canvas, white
  primary actions, graphite borders and restrained status hues.
- Terminal-style brackets, all-monospace body text, and card stacks were
  replaced by sentence-case labels, Geist sans UI type, 8–12 dp controls and a
  single hairline system.
- Chat now carries professional outlined actions, four prompt templates, an
  icon-led command palette with every registered host command, structured
  question cards, command output in the transcript, a persisted voice-language
  picker, and separate searchable agent and model sheets that scroll every host
  catalog entry instead of clipping after the first rows.
- Typing `/pair` now opens the real QR/manual pairing flow. The Files browser
  exposes a Computer action for the explicitly enabled host-wide filesystem
  browser and folder creation. Home exposes the same Computer action directly.
- The composer stop control now acts immediately on the host run instead of
  opening an extra confirmation dialog. Subagent sessions are not listed as
  independent sessions; their work remains in the parent transcript.
- Chat cursor was invisible on dark background; set to near-white.
- The boolean question field rendered its label twice; fixed and re-rendered.
- Always-allow approval had a confirmation; once was a single tap. Both now
  have explicit dialogs.
- The composer had no visible project/agent context; now shows agent/model and
  a signed-session hint.

## 5. Remaining UX validation

- Physical Android camera, Keystore and notification permission flows.
- Light-theme and landscape screenshots on device.
- TalkBack traversal and dynamic type at 200%.
- Long transcripts/tool output and large diffs on a low-memory device.
- Bottom-sheet behavior with the keyboard open.
- Tablet and foldable layout.
- Real session streaming and permission timing.

These are release gates, not hidden assumptions.

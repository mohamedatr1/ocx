/** @jsxImportSource @opentui/solid */
import { createCliRenderer } from "@opentui/core"
import { render } from "@opentui/solid"
import { createSignal } from "solid-js"

const colors = {
  background: "#12110F",
  surface: "#1A1917",
  elevated: "#22211F",
  text: "#F0EFEB",
  muted: "#93918B",
  border: "#3A3833",
  accent: "#D8FF3E",
}

function Shell(props: { directory: string; version: string; palette: boolean }) {
  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={colors.background}>
      {/* welcome banner — single column, no sidebar */}
      <box flexDirection="column" paddingLeft={2} paddingRight={2} paddingTop={1} gap={1}>
        <box flexDirection="row" gap={1}>
          <text fg={colors.accent} attributes={1}>✻</text>
          <text fg={colors.text} attributes={1}>OCX</text>
          <text fg={colors.muted}>{props.version}</text>
          <box flexGrow={1} />
          <text fg={colors.muted}>{props.directory}</text>
        </box>
        <text fg={colors.muted}>Independent AI Engineering Environment · parallel workspace preview</text>
      </box>

      {/* transcript lives in a single readable column like Claude Code */}
      <box flexDirection="column" flexGrow={1} paddingLeft={2} paddingRight={2} paddingTop={1} gap={1}>
        <box flexDirection="row" gap={1}>
          <text fg={colors.accent}>●</text>
          <text fg={colors.text}>Welcome to the new OCX workspace.</text>
        </box>
        <box flexDirection="column" paddingLeft={2} gap={1}>
          <text fg={colors.muted}>This is the focused, single-column terminal experience. Sessions,</text>
          <text fg={colors.muted}>streaming responses, tool cards, approvals and diffs will appear here.</text>
        </box>
        <box flexDirection="row" gap={1}>
          <text fg={colors.muted}>○</text>
          <text fg={colors.muted}>No session connected in this preview. Use the stable `ocx` TUI for current work.</text>
        </box>
        <box flexDirection="column" paddingLeft={2} gap={1}>
          <text fg={colors.muted}>Milestone 1 · workspace shell · status rail · command palette.</text>
        </box>
      </box>

      {/* status row above composer */}
      <box flexDirection="row" paddingLeft={2} paddingRight={2} gap={2}>
        <text fg={colors.accent}>✻</text>
        <text fg={colors.muted}>Preview mode</text>
        <text fg={colors.muted}>·</text>
        <text fg={colors.muted}>context not connected</text>
        <text fg={colors.muted}>·</text>
        <text fg={colors.muted}>tokens n/a</text>
      </box>

      {/* composer */}
      <box flexDirection="column" paddingLeft={2} paddingRight={2} paddingBottom={1} paddingTop={1}>
        <box
          flexDirection="row"
          borderStyle="rounded"
          borderColor={props.palette ? colors.accent : colors.border}
          paddingLeft={1}
          paddingRight={1}
          height={3}
        >
          <text fg={colors.accent}>› </text>
          <text fg={colors.muted}>Ask OCX to understand, plan, implement, review or verify…</text>
        </box>
      </box>

      {/* palette overlays above the composer, like an in-flow command menu */}
      {props.palette && (
        <box flexDirection="column" marginLeft={2} marginRight={2} padding={1} gap={1} backgroundColor={colors.elevated} borderStyle="rounded" borderColor={colors.border}>
          <text fg={colors.accent} attributes={1}>COMMANDS</text>
          <text fg={colors.text}>  /status     show workspace status</text>
          <text fg={colors.text}>  /model      choose a model</text>
          <text fg={colors.text}>  /diff       review changes</text>
          <text fg={colors.text}>  /memory     project knowledge</text>
          <text fg={colors.muted}>  Esc close</text>
        </box>
      )}

      {/* footer */}
      <box flexDirection="row" paddingLeft={2} paddingRight={2} paddingBottom={1} gap={2} backgroundColor={colors.surface}>
        <text fg={colors.muted}>Ctrl+K commands</text>
        <text fg={colors.muted}>·</text>
        <text fg={colors.muted}>? shortcuts</text>
        <text fg={colors.muted}>·</text>
        <text fg={colors.muted}>Esc close</text>
        <box flexGrow={1} />
        <text fg={colors.accent}>PREVIEW</text>
      </box>
    </box>
  )
}

export async function runNextTui(input: { directory: string }) {
  const renderer = await createCliRenderer({
    stdin: process.stdin,
    stdout: process.stdout,
    screenMode: "alternate-screen",
    useMouse: false,
    autoFocus: false,
    openConsoleOnError: false,
    exitOnCtrlC: false,
  })
  renderer.setBackgroundColor(colors.background)
  const [palette, setPalette] = createSignal(false)
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    renderer.destroy()
  }
  renderer.keyInput.on("keypress", (key) => {
    if (key.ctrl && key.name === "c") {
      close()
      return
    }
    if (key.name === "escape") {
      setPalette(false)
      renderer.requestRender()
      return
    }
    if (key.ctrl && key.name === "k") {
      setPalette((value) => !value)
      renderer.requestRender()
    }
  })
  const version = `v${process.env.OCX_VERSION ?? "1.0.0-rc.1"}`
  const task = render(() => <Shell directory={input.directory} version={version} palette={palette()} />, renderer)
  await renderer.idle().catch(() => {})
  await new Promise<void>((resolve) => {
    const interval = setInterval(() => {
      if (!closed) return
      clearInterval(interval)
      resolve()
    }, 50)
  })
  await task.catch(() => {})
}

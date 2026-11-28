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
  accent: "#D8FF3E",
}

function Shell(props: { directory: string; version: string; palette: boolean }) {
  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={colors.background}>
      <box flexDirection="row" padding={1} gap={2} backgroundColor={colors.surface}>
        <text fg={colors.accent} attributes={1}>OCX</text>
        <text fg={colors.muted}>Independent AI Engineering Environment</text>
        <box flexGrow={1} />
        <text fg={colors.muted}>{props.version}</text>
      </box>
      <box flexDirection="row" flexGrow={1}>
        <box flexDirection="column" width={28} padding={1} gap={1} backgroundColor={colors.surface}>
          <text fg={colors.accent} attributes={1}>WORKSPACE</text>
          <text fg={colors.text}>Project</text>
          <text fg={colors.muted}>{props.directory}</text>
          <box height={1} />
          <text fg={colors.text}>Sessions</text>
          <text fg={colors.muted}>No active session in this preview</text>
          <box height={1} />
          <text fg={colors.text}>Context</text>
          <text fg={colors.muted}>Index / memory / tokens</text>
          <text fg={colors.muted}>available in the next milestone</text>
        </box>
        <box flexDirection="column" flexGrow={1} padding={2} gap={1}>
          <text fg={colors.text} attributes={1}>OCX NEXT WORKSPACE</text>
          <text fg={colors.muted}>A new frontend shell running beside the stable TUI.</text>
          <box height={1} />
          <text fg={colors.text}>Milestone 1</text>
          <text fg={colors.muted}>Workspace shell, status rail, keyboard entry points.</text>
          <box height={1} />
          <text fg={colors.muted}>Session streaming, tool cards, approvals and diffs are</text>
          <text fg={colors.muted}>intentionally not wired yet; use `ocx` for the stable TUI.</text>
          {props.palette && (
            <box flexDirection="column" padding={1} gap={1} backgroundColor={colors.elevated}>
              <text fg={colors.accent}>COMMAND PALETTE</text>
              <text fg={colors.text}>  ocx doctor       Diagnose installation</text>
              <text fg={colors.text}>  ocx index status Show project index</text>
              <text fg={colors.text}>  ocx memory list  Project memory</text>
              <text fg={colors.text}>  ocx model list   Models and routing</text>
              <text fg={colors.muted}>  Esc close</text>
            </box>
          )}
        </box>
      </box>
      <box flexDirection="row" padding={1} gap={2} backgroundColor={colors.surface}>
        <text fg={colors.muted}>Ctrl+K palette</text>
        <text fg={colors.muted}>Esc close</text>
        <text fg={colors.muted}>Ctrl+C exit</text>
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
      return
    }
    if (key.ctrl && key.name === "k") {
      setPalette((value) => !value)
      renderer.requestRender()
    }
  })
  const version = `OCX ${process.env.OCX_VERSION ?? "1.0.0-rc.1"}`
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

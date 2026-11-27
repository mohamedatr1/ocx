import fs from "node:fs"
import path from "node:path"
import { renderSVG } from "@opencode/util/qr"
import type { OcxPaths } from "@opencode/ocx/paths"

export type PairingPageInput = Readonly<{
  publicUrl: string
  displayCode: string
  expiresAt: string
  fingerprint: string
}>

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
}

/**
 * Write a local, high-contrast pairing page. Terminal QR renderers depend on
 * font cell geometry and often wrap inside a TUI dialog; a browser page gives
 * the camera a square, unscaled QR with a proper quiet zone.
 */
export function writePairingPage(paths: OcxPaths, payload: string, input: PairingPageInput) {
  const directory = path.join(paths.state, "remote")
  const file = path.join(directory, "pairing-qr.html")
  fs.mkdirSync(directory, { recursive: true })
  const svg = renderSVG(payload, { border: 4 })
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>OCX Remote pairing</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#000;color:#ededed;font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:28px}
main{width:min(760px,100%);border:1px solid #262626;border-radius:12px;background:#0a0a0a;padding:24px;text-align:center}
h1{font-size:22px;margin:0 0 4px}p{margin:4px 0;color:#a1a1a1}img{width:min(680px,100%);height:auto;display:block;margin:20px auto;background:#fff;border-radius:6px}
code{color:#ededed}small{color:#666;display:block;margin-top:14px}
</style>
<main>
<h1>OCX Remote pairing</h1>
<p>Scan this code with the OCX Remote app, then approve the device in the TUI.</p>
<img alt="OCX Remote pairing QR code" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">
<p><code>${escapeHtml(input.displayCode)}</code></p>
<p>${escapeHtml(input.publicUrl)}</p>
<p>Expires ${escapeHtml(new Date(input.expiresAt).toLocaleString())}</p>
<p>Server ${escapeHtml(input.fingerprint)}</p>
<small>This page is local and single-use. The pairing code expires automatically.</small>
</main>
</html>
`
  fs.writeFileSync(file, html, { mode: 0o600 })
  return file
}

export function openPairingPage(file: string) {
  const command =
    process.platform === "win32"
      ? [
          "powershell.exe",
          "-NoProfile",
          "-NonInteractive",
          "-WindowStyle",
          "Hidden",
          "-Command",
          `Start-Process -FilePath '${file.replaceAll("'", "''")}'`,
        ]
      : process.platform === "darwin"
        ? ["open", file]
        : ["xdg-open", file]
  try {
    const child = Bun.spawn({ cmd: command, stdout: "ignore", stderr: "ignore" })
    child.unref?.()
    return true
  } catch {
    return false
  }
}

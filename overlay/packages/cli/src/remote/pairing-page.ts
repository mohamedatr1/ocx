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
  const publicUrl = input.publicUrl.replace(/\/+$/, "")
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OCX Remote pairing</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#000;color:#ededed;font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px}
main{width:min(780px,100%);border:1px solid #262626;border-radius:12px;background:#0a0a0a;padding:26px;text-align:center}
h1{font-size:22px;margin:0 0 6px}p{margin:6px 0;color:#a1a1a1}img{width:min(680px,100%);height:auto;display:block;margin:18px auto;background:#fff;border-radius:6px}
code{color:#ededed}.steps{text-align:left;max-width:560px;margin:14px auto;padding:0;list-style:none;color:#c9c9c9}.steps li{padding:5px 0}.steps b{color:#fff}
.code{font:600 30px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;color:#fff;margin:18px 0 8px}
.row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px 0}
button,a.button{appearance:none;border:1px solid #3a3a3a;border-radius:6px;background:#161616;color:#ededed;padding:9px 14px;font:14px system-ui,sans-serif;cursor:pointer;text-decoration:none}
button:hover,a.button:hover{background:#222}.meta{font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;color:#8a8a8a;overflow-wrap:anywhere}
small{color:#666;display:block;margin-top:16px}
</style>
<main>
<h1>OCX Remote pairing</h1>
<p>Scan this code with the OCX Remote app, or paste the pairing link into <b>Add computer &rarr; Enter address and code</b>.</p>
<img alt="OCX Remote pairing QR code" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">
<div class="code" id="pairing-code">${escapeHtml(input.displayCode)}</div>
<div class="row">
<button data-copy="${escapeHtml(input.displayCode)}">Copy code</button>
<button data-copy="${escapeHtml(payload)}">Copy pairing link</button>
<a class="button" href="${escapeHtml(publicUrl)}/v1/health" target="_blank" rel="noreferrer">Test connection</a>
</div>
<ul class="steps">
<li><b>1.</b> Open <b>OCX Remote</b> on the phone and tap <b>Scan QR code</b>.</li>
<li><b>2.</b> On the computer, approve the device when it appears.</li>
<li><b>3.</b> If the camera cannot scan, copy the pairing link and paste it in the manual entry screen.</li>
</ul>
<p class="meta">Address ${escapeHtml(publicUrl)}</p>
<p class="meta" id="expiry">Expires ${escapeHtml(new Date(input.expiresAt).toLocaleString())}</p>
<p class="meta">Server ${escapeHtml(input.fingerprint)}</p>
<small>This page is local and single-use. Do not share the pairing code.</small>
</main>
<script>
const expires = Date.parse(${JSON.stringify(input.expiresAt)});
const expiry = document.getElementById("expiry");
const tick = () => {
  if (!Number.isFinite(expires)) return;
  const left = Math.max(0, Math.floor((expires - Date.now()) / 1000));
  expiry.textContent = left > 0
    ? "Expires in " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
    : "Code expired; run ocx remote pair again";
};
tick();
setInterval(tick, 1000);
const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  return ok;
};
for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent;
  button.addEventListener("click", async () => {
    await copy(button.dataset.copy || "");
    button.textContent = "Copied";
    setTimeout(() => { button.textContent = label; }, 1500);
  });
}
</script>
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

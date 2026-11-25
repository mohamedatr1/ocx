import fs from "node:fs"
import path from "node:path"
import { OcxError } from "../util/errors.js"
import { ensureDir, sha256File } from "../util/fs.js"

export type VerifiedDownload = {
  readonly url: string
  readonly target: string
  readonly sha256: string
  readonly size: number
  readonly label: string
  readonly onProgress?: (received: number, total: number) => void
}

// Downloads a pinned file, verifies its SHA-256 and only then moves it into place.
// Existing files are re-hashed, so a truncated or tampered file is never accepted.
export async function downloadVerified(options: VerifiedDownload) {
  ensureDir(path.dirname(options.target))
  if (fs.existsSync(options.target)) {
    const hash = await sha256File(options.target)
    if (hash === options.sha256) return { downloaded: false }
    throw new OcxError(
      `${options.label}-corrupt`,
      `${options.target} exists but its SHA-256 does not match the verified manifest. Move it away and retry.`,
      1,
    )
  }
  const response = await fetch(options.url, {
    redirect: "follow",
    headers: { "user-agent": "ocx-voice" },
    signal: AbortSignal.timeout(30 * 60_000),
  })
  if (!response.ok) throw new OcxError(`${options.label}-download`, `${options.label} download failed with HTTP ${response.status}`, 1)
  if (response.url && !/^(?:[a-z0-9-]+\.)*(?:huggingface\.co|hf\.co)$/i.test(new URL(response.url).hostname)) {
    throw new OcxError(
      `${options.label}-download`,
      `${options.label} download redirected to an unexpected host: ${new URL(response.url).host}`,
      1,
    )
  }
  const reader = response.body?.getReader()
  if (!reader) throw new OcxError(`${options.label}-download`, "download response had no body", 1)
  const temp = `${options.target}.${process.pid}.tmp`
  let installed = false
  try {
    const handle = fs.openSync(temp, "w", 0o600)
    const hasher = new Bun.CryptoHasher("sha256")
    let received = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        received += value.byteLength
        if (received > options.size + 1024) {
          throw new OcxError(`${options.label}-download`, "download exceeded the expected size", 1)
        }
        hasher.update(value)
        fs.writeSync(handle, value)
        options.onProgress?.(received, options.size)
      }
    } finally {
      fs.closeSync(handle)
    }
    const hash = hasher.digest("hex")
    if (hash !== options.sha256) {
      throw new OcxError(
        `${options.label}-hash`,
        `downloaded ${options.label} hash ${hash} does not match the pinned SHA-256`,
        1,
      )
    }
    fs.renameSync(temp, options.target)
    installed = true
    return { downloaded: true }
  } finally {
    if (!installed) fs.rmSync(temp, { force: true })
  }
}

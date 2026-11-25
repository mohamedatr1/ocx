import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { downloadVerified } from "./download.js"

export type VadModel = {
  readonly id: string
  readonly file: string
  readonly url: string
  readonly sha256: string
  readonly size: number
  readonly license: string
  readonly note: string
}

// ggml-org/whisper-vad publishes this conversion of Silero VAD for whisper.cpp.
// The hash is pinned so a changed upstream file is rejected instead of used silently.
export const VAD_MODEL: VadModel = {
  id: "silero-v6.2.0",
  file: "ggml-silero-v6.2.0.bin",
  url: "https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v6.2.0.bin",
  sha256: "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987",
  size: 885_098,
  license: "MIT (Silero VAD v6.2.0, ggml-org conversion)",
  note: "Small VAD model used by whisper.cpp to trim silence and split long recordings.",
}

export function vadModelPath(paths: OcxPaths) {
  return path.join(paths.models, VAD_MODEL.file)
}

export function resolveVadModel(paths: OcxPaths, configured?: string): string | undefined {
  const candidates = [configured, process.env.OCX_VAD_MODEL, vadModelPath(paths)]
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  return undefined
}

export async function installVadModel(paths: OcxPaths, onProgress?: (received: number, total: number) => void) {
  const target = vadModelPath(paths)
  const download = await downloadVerified({
    url: VAD_MODEL.url,
    target,
    sha256: VAD_MODEL.sha256,
    size: VAD_MODEL.size,
    label: "voice-vad",
    onProgress,
  })
  return { path: target, downloaded: download.downloaded }
}

export function vadStatus(paths: OcxPaths, configured?: string) {
  const resolved = resolveVadModel(paths, configured)
  return {
    model: VAD_MODEL,
    path: resolved ?? null,
    installed: Boolean(resolved),
  }
}

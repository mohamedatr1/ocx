import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { ensureDir, sha256File } from "../util/fs.js"

export type VoiceModel = {
  readonly id: string
  readonly file: string
  readonly url: string
  readonly sha256: string
  readonly size: number
  readonly license: string
  readonly languages: string
  readonly note: string
}

// Hashes are the Hugging Face LFS SHA-256 values for ggerganov/whisper.cpp.
// Model weights derive from OpenAI Whisper (MIT); the runtime is whisper.cpp (MIT).
export const VOICE_MODELS: readonly VoiceModel[] = [
  {
    id: "tiny",
    file: "ggml-tiny.bin",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin",
    sha256: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
    size: 77691713,
    license: "MIT (OpenAI Whisper weights via whisper.cpp)",
    languages: "multilingual (Arabic, English, French included)",
    note: "Fastest and least accurate; suitable for short commands only.",
  },
  {
    id: "base",
    file: "ggml-base.bin",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin",
    sha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
    size: 147951465,
    license: "MIT (OpenAI Whisper weights via whisper.cpp)",
    languages: "multilingual (Arabic, English, French included)",
    note: "Recommended balance for dictation on CPU.",
  },
  {
    id: "small",
    file: "ggml-small.bin",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin",
    sha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
    size: 487601967,
    license: "MIT (OpenAI Whisper weights via whisper.cpp)",
    languages: "multilingual (Arabic, English, French included)",
    note: "Higher accuracy, slower; better for Arabic dialects but still limited.",
  },
]

export function modelById(id: string) {
  const model = VOICE_MODELS.find((item) => item.id === id)
  if (!model) {
    throw new OcxError("voice-model-unknown", `unknown voice model: ${id}. Known models: ${VOICE_MODELS.map((item) => item.id).join(", ")}`, 2)
  }
  return model
}

export function modelPath(paths: OcxPaths, model: VoiceModel) {
  return path.join(paths.models, model.file)
}

export function installedModels(paths: OcxPaths) {
  return VOICE_MODELS.map((model) => {
    const file = modelPath(paths, model)
    return { ...model, path: file, installed: fs.existsSync(file) }
  })
}

export async function downloadModel(paths: OcxPaths, id: string, onProgress?: (received: number, total: number) => void) {
  const model = modelById(id)
  ensureDir(paths.models)
  const target = modelPath(paths, model)
  if (fs.existsSync(target)) {
    const hash = await sha256File(target)
    if (hash === model.sha256) return { model, path: target, downloaded: false }
    throw new OcxError(
      "voice-model-corrupt",
      `${target} exists but its SHA-256 does not match the verified manifest. Move it away and retry.`,
      1,
    )
  }
  const response = await fetch(model.url, {
    redirect: "follow",
    headers: { "user-agent": "ocx-voice" },
    signal: AbortSignal.timeout(30 * 60_000),
  })
  if (!response.ok) throw new OcxError("voice-download", `model download failed with HTTP ${response.status}`, 1)
  if (response.url && !/^(?:[a-z0-9-]+\.)*(?:huggingface\.co|hf\.co)$/i.test(new URL(response.url).hostname)) {
    throw new OcxError("voice-download", `model download redirected to an unexpected host: ${new URL(response.url).host}`, 1)
  }
  const reader = response.body?.getReader()
  if (!reader) throw new OcxError("voice-download", "download response had no body", 1)
  const temp = `${target}.${process.pid}.tmp`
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
        if (received > model.size + 1024) throw new OcxError("voice-download", "download exceeded the expected size", 1)
        hasher.update(value)
        fs.writeSync(handle, value)
        onProgress?.(received, model.size)
      }
    } finally {
      fs.closeSync(handle)
    }
    const hash = hasher.digest("hex")
    if (hash !== model.sha256) {
      throw new OcxError("voice-model-hash", `downloaded model hash ${hash} does not match the pinned SHA-256`, 1)
    }
    fs.renameSync(temp, target)
    installed = true
    return { model, path: target, downloaded: true }
  } finally {
    if (!installed) fs.rmSync(temp, { force: true })
  }
}

export function removeModel(paths: OcxPaths, id: string) {
  const model = modelById(id)
  const target = modelPath(paths, model)
  if (!fs.existsSync(target)) return false
  fs.rmSync(target, { force: true })
  return true
}

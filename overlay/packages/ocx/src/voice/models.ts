import fs from "node:fs"
import path from "node:path"
import type { OcxPaths } from "../paths.js"
import { OcxError } from "../util/errors.js"
import { downloadVerified } from "./download.js"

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
  {
    id: "arabic-dialectal",
    file: "ggml-arabic-dialectal-q5_0.bin",
    url: "https://huggingface.co/JoaoZaokk/whisper-large-v3-turbo-arabic-dialectal-v2-ggml/resolve/main/ggml-whisper-large-v3-turbo-arabic-dialectal-v2-q5_0.bin",
    sha256: "325b7dc691ac04174d91abbd58af74543236a146b87ea2f2f9ecfd9b260a9b6a",
    size: 574041195,
    license: "Apache-2.0 (oddadmix Arabic dialectal fine-tune; GGML conversion by JoaoZaokk)",
    languages: "Arabic (MSA and dialectal), mixed Arabic/English technical speech",
    note: "Experimental Arabic/dialectal fine-tune; large and slower on CPU. Evaluate on your own speech.",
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
  const target = modelPath(paths, model)
  const download = await downloadVerified({
    url: model.url,
    target,
    sha256: model.sha256,
    size: model.size,
    label: "voice-model",
    onProgress,
  })
  return { model, path: target, downloaded: download.downloaded }
}

export function removeModel(paths: OcxPaths, id: string) {
  const model = modelById(id)
  const target = modelPath(paths, model)
  if (!fs.existsSync(target)) return false
  fs.rmSync(target, { force: true })
  return true
}

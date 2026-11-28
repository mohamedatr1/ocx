import fs from "node:fs"
import path from "node:path"
import { OcxError } from "./util/errors.js"
import { languageCode as code } from "./voice/language.js"
import { VOICE_PROFILE_IDS, type VoiceProfile } from "./voice/profiles.js"
import { ensureDir, readTextIfExists, writeFileAtomic } from "./util/fs.js"
import { editJsonc, parseJsonc } from "./util/json.js"
import type { OcxPaths } from "./paths.js"

export type VoicePolishModel = {
  providerID: string
  id: string
  variant?: string
}

export type VoiceConfig = {
  enginePath?: string
  modelPath?: string
  language: string
  profile: VoiceProfile
  vad: boolean
  vadMinSeconds: number
  vadModelPath?: string
  normalize: boolean
  autoGain: boolean
  developerVocabulary: boolean
  mixedLanguage: boolean
  decode: "fast" | "balanced" | "accurate"
  transliterations: Record<string, string>
  vocabulary: string[]
  keepAudio: boolean
  maxSeconds: number
  polish: "off" | "ai"
  polishModel?: VoicePolishModel
  tts: {
    enginePath?: string
    modelPath?: string
  }
}

export type IndexConfig = {
  maxFileBytes: number
  maxFiles: number
  maxBuildBytes: number
  exclude: string[]
  include: string[]
}

export type SecurityConfig = {
  profile: "off" | "conservative"
  audit: boolean
  osvOnline: boolean
}

export type QualityConfig = {
  timeoutMs: number
  autoFixRetries: number
}

export type OcxConfig = {
  schemaVersion: 1
  voice: VoiceConfig
  index: IndexConfig
  memory: { enabled: boolean }
  security: SecurityConfig
  quality: QualityConfig
  models: { autoSwitch: boolean; profiles: Record<string, string[]> }
  update: { channel: string; endpoint?: string; requireSignature: boolean }
  eval: { timeoutMs: number }
}

export function defaultConfig(): OcxConfig {
  return {
    schemaVersion: 1,
    voice: {
      language: "auto",
      profile: "balanced",
      vad: false,
      vadMinSeconds: 30,
      normalize: false,
      autoGain: true,
      developerVocabulary: true,
      mixedLanguage: true,
      decode: "balanced",
      transliterations: {},
      vocabulary: [],
      keepAudio: false,
      maxSeconds: 120,
      polish: "off",
      tts: {},
    },
    index: {
      maxFileBytes: 1_000_000,
      maxFiles: 200_000,
      maxBuildBytes: 768 * 1024 * 1024,
      exclude: [],
      include: [],
    },
    memory: { enabled: false },
    security: { profile: "off", audit: true, osvOnline: false },
    quality: { timeoutMs: 600_000, autoFixRetries: 2 },
    models: { autoSwitch: false, profiles: {} },
    update: { channel: "stable", requireSignature: true },
    eval: { timeoutMs: 900_000 },
  }
}

export function configPath(paths: OcxPaths) {
  return path.join(paths.config, "ocx.jsonc")
}

export type LoadedConfig = {
  readonly config: OcxConfig
  readonly path: string
  readonly exists: boolean
}

export async function loadConfig(paths: OcxPaths): Promise<LoadedConfig> {
  const file = configPath(paths)
  const text = await readTextIfExists(file)
  if (text === undefined) return { config: defaultConfig(), path: file, exists: false }
  const raw = parseJsonc<unknown>(text, file)
  return { config: validateConfig(raw, file), path: file, exists: true }
}

export async function saveConfig(paths: OcxPaths, config: OcxConfig) {
  ensureDir(paths.config)
  await writeFileAtomic(configPath(paths), JSON.stringify(config, null, 2) + "\n")
  return configPath(paths)
}

export async function updateConfig(paths: OcxPaths, update: (current: OcxConfig) => OcxConfig) {
  const loaded = await loadConfig(paths)
  const next = update(loaded.config)
  if (!loaded.exists) return saveConfig(paths, next)
  const text = (await readTextIfExists(loaded.path)) ?? "{}\n"
  const before = loaded.config as unknown as Record<string, unknown>
  const after = next as unknown as Record<string, unknown>
  let merged = text
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue
    merged = editJsonc(merged, [key], after[key])
  }
  ensureDir(paths.config)
  await writeFileAtomic(loaded.path, merged.endsWith("\n") ? merged : merged + "\n")
  return loaded.path
}

function fail(file: string, key: string, expected: string): never {
  throw new OcxError("config-invalid", `${file}: "${key}" must be ${expected}`, 2)
}

function object(value: unknown, file: string, key: string): Record<string, unknown> {
  if (value === undefined) return {}
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(file, key, "an object")
  return value as Record<string, unknown>
}

function string(value: unknown, file: string, key: string, fallback?: string) {
  if (value === undefined) {
    if (fallback !== undefined) return fallback
    return fail(file, key, "a string")
  }
  if (typeof value !== "string") fail(file, key, "a string")
  return value
}

function boolean(value: unknown, file: string, key: string, fallback: boolean) {
  if (value === undefined) return fallback
  if (typeof value !== "boolean") fail(file, key, "a boolean")
  return value
}

function count(value: unknown, file: string, key: string, fallback: number, minimum = 0) {
  if (value === undefined) return fallback
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum) {
    fail(file, key, `a number >= ${minimum}`)
  }
  return Math.floor(value)
}

function stringArray(value: unknown, file: string, key: string) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) fail(file, key, "an array of strings")
  return value as string[]
}

function language(value: unknown, file: string) {
  const parsed = string(value, file, "voice.language", "auto")
  if (!code(parsed)) fail(file, "voice.language", "a two- or three-letter Whisper language code, or auto")
  return code(parsed) ?? "auto"
}

function voiceProfile(value: unknown, file: string) {
  const parsed = string(value, file, "voice.profile", "balanced")
  if (!VOICE_PROFILE_IDS.includes(parsed as VoiceProfile)) {
    fail(file, "voice.profile", `one of ${VOICE_PROFILE_IDS.join(", ")}`)
  }
  return parsed as VoiceProfile
}

function voiceDecode(value: unknown, file: string) {
  const parsed = string(value, file, "voice.decode", "balanced")
  if (parsed !== "fast" && parsed !== "balanced" && parsed !== "accurate") {
    fail(file, "voice.decode", 'one of "fast", "balanced", "accurate"')
  }
  return parsed
}

function voicePolish(value: unknown, file: string) {
  const parsed = string(value, file, "voice.polish", "off")
  if (parsed !== "off" && parsed !== "ai") fail(file, "voice.polish", 'one of "off", "ai"')
  return parsed
}

function voicePolishModel(value: unknown, file: string): VoicePolishModel {
  const model = object(value, file, "voice.polishModel")
  const providerID = string(model.providerID, file, "voice.polishModel.providerID")
  const id = string(model.id, file, "voice.polishModel.id")
  const variant = model.variant === undefined ? undefined : string(model.variant, file, "voice.polishModel.variant")
  if (!providerID.trim() || !id.trim()) fail(file, "voice.polishModel", "an object with non-empty providerID and id")
  return { providerID, id, ...(variant ? { variant } : {}) }
}

export function validateConfig(raw: unknown, file: string): OcxConfig {
  const defaults = defaultConfig()
  const root = object(raw, file, "<root>")
  const voice = object(root.voice, file, "voice")
  const tts = object(voice.tts, file, "voice.tts")
  const index = object(root.index, file, "index")
  const memory = object(root.memory, file, "memory")
  const security = object(root.security, file, "security")
  const quality = object(root.quality, file, "quality")
  const models = object(root.models, file, "models")
  const update = object(root.update, file, "update")
  const evaluation = object(root.eval, file, "eval")

  const profile = string(security.profile, file, "security.profile", defaults.security.profile)
  if (profile !== "off" && profile !== "conservative") {
    fail(file, "security.profile", 'one of "off", "conservative"')
  }

  const profiles: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(object(models.profiles, file, "models.profiles"))) {
    profiles[key] = stringArray(value, file, `models.profiles.${key}`)
  }

  const transliterations: Record<string, string> = {}
  for (const [key, value] of Object.entries(object(voice.transliterations, file, "voice.transliterations"))) {
    if (typeof value !== "string" || !key.trim() || !value.trim()) {
      fail(file, "voice.transliterations", "a map of non-empty source and target strings")
    }
    transliterations[key] = value
  }

  return {
    schemaVersion: 1,
    voice: {
      enginePath: voice.enginePath === undefined ? undefined : string(voice.enginePath, file, "voice.enginePath"),
      modelPath: voice.modelPath === undefined ? undefined : string(voice.modelPath, file, "voice.modelPath"),
      language: language(voice.language, file),
      profile: voiceProfile(voice.profile, file),
      vad: boolean(voice.vad, file, "voice.vad", defaults.voice.vad),
      vadMinSeconds: count(voice.vadMinSeconds, file, "voice.vadMinSeconds", defaults.voice.vadMinSeconds),
      vadModelPath: voice.vadModelPath === undefined ? undefined : string(voice.vadModelPath, file, "voice.vadModelPath"),
      normalize: boolean(voice.normalize, file, "voice.normalize", defaults.voice.normalize),
      autoGain: boolean(voice.autoGain, file, "voice.autoGain", defaults.voice.autoGain),
      developerVocabulary: boolean(
        voice.developerVocabulary,
        file,
        "voice.developerVocabulary",
        defaults.voice.developerVocabulary,
      ),
      mixedLanguage: boolean(voice.mixedLanguage, file, "voice.mixedLanguage", defaults.voice.mixedLanguage),
      decode: voiceDecode(voice.decode, file),
      transliterations,
      vocabulary: stringArray(voice.vocabulary, file, "voice.vocabulary"),
      keepAudio: boolean(voice.keepAudio, file, "voice.keepAudio", defaults.voice.keepAudio),
      maxSeconds: count(voice.maxSeconds, file, "voice.maxSeconds", defaults.voice.maxSeconds, 1),
      polish: voicePolish(voice.polish, file),
      polishModel: voice.polishModel === undefined ? undefined : voicePolishModel(voice.polishModel, file),
      tts: {
        enginePath: tts.enginePath === undefined ? undefined : string(tts.enginePath, file, "voice.tts.enginePath"),
        modelPath: tts.modelPath === undefined ? undefined : string(tts.modelPath, file, "voice.tts.modelPath"),
      },
    },
    index: {
      maxFileBytes: count(index.maxFileBytes, file, "index.maxFileBytes", defaults.index.maxFileBytes, 1024),
      maxFiles: count(index.maxFiles, file, "index.maxFiles", defaults.index.maxFiles, 1),
      maxBuildBytes: count(index.maxBuildBytes, file, "index.maxBuildBytes", defaults.index.maxBuildBytes, 1024 * 1024),
      exclude: stringArray(index.exclude, file, "index.exclude"),
      include: stringArray(index.include, file, "index.include"),
    },
    memory: { enabled: boolean(memory.enabled, file, "memory.enabled", defaults.memory.enabled) },
    security: {
      profile,
      audit: boolean(security.audit, file, "security.audit", defaults.security.audit),
      osvOnline: boolean(security.osvOnline, file, "security.osvOnline", defaults.security.osvOnline),
    },
    quality: {
      timeoutMs: count(quality.timeoutMs, file, "quality.timeoutMs", defaults.quality.timeoutMs, 1_000),
      autoFixRetries: count(quality.autoFixRetries, file, "quality.autoFixRetries", defaults.quality.autoFixRetries),
    },
    models: {
      autoSwitch: boolean(models.autoSwitch, file, "models.autoSwitch", defaults.models.autoSwitch),
      profiles,
    },
    update: {
      channel: string(update.channel, file, "update.channel", defaults.update.channel),
      endpoint: update.endpoint === undefined ? undefined : string(update.endpoint, file, "update.endpoint"),
      requireSignature:
        update.requireSignature === undefined ? defaults.update.requireSignature : boolean(update.requireSignature, file, "update.requireSignature", defaults.update.requireSignature),
    },
    eval: {
      timeoutMs: count(evaluation.timeoutMs, file, "eval.timeoutMs", defaults.eval.timeoutMs, 1_000),
    },
  }
}

export function configExists(paths: OcxPaths) {
  return fs.existsSync(configPath(paths))
}

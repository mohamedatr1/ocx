import os from "node:os"
import { OcxError } from "../util/errors.js"

export const VOICE_PROFILE_IDS = ["lightweight", "balanced", "high_accuracy", "arabic_dialectal", "custom"] as const
export type VoiceProfile = (typeof VOICE_PROFILE_IDS)[number]

export type VoiceProfileInfo = {
  readonly id: VoiceProfile
  readonly model?: string
  readonly label: string
  readonly modelSize: string
  readonly memory: string
  readonly note: string
}

export const VOICE_PROFILES: readonly VoiceProfileInfo[] = [
  {
    id: "lightweight",
    model: "tiny",
    label: "Lightweight",
    modelSize: "~78 MB",
    memory: "~150 MB estimated",
    note: "Fastest startup and lowest memory; best for short commands and older CPUs.",
  },
  {
    id: "balanced",
    model: "base",
    label: "Balanced",
    modelSize: "~148 MB",
    memory: "~300 MB estimated",
    note: "Recommended default for developer dictation on CPU.",
  },
  {
    id: "high_accuracy",
    model: "small",
    label: "High accuracy",
    modelSize: "~488 MB",
    memory: "~800 MB estimated",
    note: "Better recognition, slower; recommended only on larger machines.",
  },
  {
    id: "arabic_dialectal",
    model: "arabic-dialectal",
    label: "Arabic dialectal",
    modelSize: "~574 MB",
    memory: "~1.2 GB estimated",
    note: "Experimental Arabic/MSA/dialectal fine-tune; evaluate on your speech; slower CPU inference.",
  },
  {
    id: "custom",
    label: "Custom",
    modelSize: "user-selected",
    memory: "user-selected",
    note: "Use an explicit --model or a configured modelPath.",
  },
]

export function profileById(id: string): VoiceProfileInfo {
  const profile = VOICE_PROFILES.find((item) => item.id === id)
  if (!profile) {
    throw new OcxError(
      "voice-profile",
      `unknown voice profile: ${id}. Use one of ${VOICE_PROFILE_IDS.join(", ")}.`,
      2,
    )
  }
  return profile
}

export function modelForProfile(id: VoiceProfile) {
  return profileById(id).model
}

export function recommendProfile(totalMemory = os.totalmem(), cpus = os.cpus().length): VoiceProfile {
  const gib = totalMemory / 1024 / 1024 / 1024
  if (gib < 8) return "lightweight"
  if (gib >= 32 && cpus >= 12) return "high_accuracy"
  return "balanced"
}

export function hardwareProfile() {
  const totalMemory = os.totalmem()
  const cpus = os.cpus().length
  return {
    platform: process.platform,
    arch: process.arch,
    cpus,
    totalMemory,
    totalMemoryGiB: Math.round((totalMemory / 1024 / 1024 / 1024) * 10) / 10,
    recommended: recommendProfile(totalMemory, cpus),
  }
}

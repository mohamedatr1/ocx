export * as OcxRouterPolicy from "./ocx-router-policy.js"

import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export type RouterPolicy = {
  readonly providerID: string
  readonly id: string
  readonly task?: string
  readonly appliedAt?: string
  readonly inputCostPerMillion?: number
  readonly outputCostPerMillion?: number
}

export function routerPolicyPath(env: NodeJS.ProcessEnv = process.env) {
  const base = env.OCX_HOME || os.homedir()
  const data = env.OCX_DATA_DIR || path.join(env.XDG_DATA_HOME || path.join(base, ".local", "share"), "ocx")
  return path.join(data, "router-policy.json")
}

export function loadRouterPolicy(env: NodeJS.ProcessEnv = process.env): RouterPolicy | null {
  const file = routerPolicyPath(env)
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<RouterPolicy>
    if (typeof value.providerID !== "string" || typeof value.id !== "string") return null
    if (!/^[A-Za-z0-9._-]{1,120}$/.test(value.providerID) || !/^[A-Za-z0-9._:/-]{1,160}$/.test(value.id)) return null
    return {
      providerID: value.providerID,
      id: value.id,
      task: value.task,
      appliedAt: value.appliedAt,
      inputCostPerMillion: typeof value.inputCostPerMillion === "number" ? value.inputCostPerMillion : undefined,
      outputCostPerMillion: typeof value.outputCostPerMillion === "number" ? value.outputCostPerMillion : undefined,
    }
  } catch {
    return null
  }
}

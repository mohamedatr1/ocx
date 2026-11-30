import crypto from "node:crypto"
import os from "node:os"
import path from "node:path"

export type Platform = "win32" | "darwin" | "linux" | "other"

export type OcxPaths = {
  readonly home: string
  readonly data: string
  readonly config: string
  readonly state: string
  readonly cache: string
  readonly tmp: string
  readonly log: string
  readonly models: string
  readonly voice: string
  readonly eval: string
  readonly backups: string
  readonly db: string
  readonly indexDb: string
  readonly memoryDb: string
}

export type PathEnv = Record<string, string | undefined>

export function platformName(platform: string = process.platform): Platform {
  if (platform === "win32" || platform === "darwin" || platform === "linux") return platform
  return "other"
}

// Upstream OpenCode uses XDG-style roots on every platform, including Windows.
// OCX follows the same convention with its own namespace so paths are predictable.
function xdg(env: PathEnv, name: string, home: string) {
  if (name === "data") return env.XDG_DATA_HOME || path.join(home, ".local", "share")
  if (name === "config") return env.XDG_CONFIG_HOME || path.join(home, ".config")
  if (name === "state") return env.XDG_STATE_HOME || path.join(home, ".local", "state")
  return env.XDG_CACHE_HOME || path.join(home, ".cache")
}

export function resolvePaths(env: PathEnv = process.env, home: string = os.homedir()): OcxPaths {
  const base = env.OCX_HOME || home
  const data = env.OCX_DATA_DIR || path.join(xdg(env, "data", base), "ocx")
  const config = env.OCX_CONFIG_DIR || path.join(xdg(env, "config", base), "ocx")
  const state = env.OCX_STATE_DIR || path.join(xdg(env, "state", base), "ocx")
  const cache = env.OCX_CACHE_DIR || path.join(xdg(env, "cache", base), "ocx")
  const tmp = env.OCX_TMP_DIR || path.join(env.TEMP || env.TMP || os.tmpdir(), `ocx-${tmpSuffix(home)}`)
  return {
    home: base,
    data,
    config,
    state,
    cache,
    tmp,
    log: path.join(data, "log"),
    models: path.join(data, "models"),
    voice: path.join(data, "voice"),
    eval: path.join(data, "eval"),
    backups: path.join(data, "backups"),
    db: env.OCX_DB || path.join(data, "ocx.db"),
    indexDb: env.OCX_INDEX_DB || path.join(data, "index.db"),
    memoryDb: env.OCX_MEMORY_DB || path.join(data, "memory.db"),
  }
}

function tmpSuffix(home: string) {
  const uid = typeof process.getuid === "function" ? process.getuid() : undefined
  if (uid !== undefined) return String(uid)
  return crypto.createHash("sha256").update(home).digest("hex").slice(0, 12)
}

export type OpencodePaths = {
  readonly home: string
  readonly data: string
  readonly config: string
  readonly state: string
  readonly cache: string
  readonly tmp: string
  readonly db: string
  readonly cliConfig: string
}

function channelName(env: PathEnv) {
  return env.OPENCODE_CHANNEL || "latest"
}

export function opencodePaths(env: PathEnv = process.env, home: string = os.homedir()): OpencodePaths {
  const isolated = env.OCX_ISOLATED === "1"
  const data = isolated ? env.OCX_DATA_DIR || path.join(env.XDG_DATA_HOME || path.join(home, ".local", "share"), "ocx") : path.join(env.XDG_DATA_HOME || path.join(home, ".local", "share"), "opencode")
  const config = isolated ? env.OCX_CONFIG_DIR || path.join(env.XDG_CONFIG_HOME || path.join(home, ".config"), "ocx") : env.OPENCODE_CONFIG_DIR || path.join(env.XDG_CONFIG_HOME || path.join(home, ".config"), "opencode")
  const state = isolated ? env.OCX_STATE_DIR || path.join(env.XDG_STATE_HOME || path.join(home, ".local", "state"), "ocx") : path.join(env.XDG_STATE_HOME || path.join(home, ".local", "state"), "opencode")
  const cache = isolated ? env.OCX_CACHE_DIR || path.join(env.XDG_CACHE_HOME || path.join(home, ".cache"), "ocx") : path.join(env.XDG_CACHE_HOME || path.join(home, ".cache"), "opencode")
  const channel = channelName(env)
  const stable = ["latest", "dev", "beta", "next", "prod"].includes(channel)
  const dbName = env.OPENCODE_DISABLE_CHANNEL_DB === "1" || env.OPENCODE_DISABLE_CHANNEL_DB === "true" || stable
    ? "opencode.db"
    : `opencode-${channel.replace(/[^a-zA-Z0-9._-]/g, "-")}.db`
  return {
    home,
    data,
    config,
    state,
    cache,
    tmp: isolated ? env.OCX_TMP_DIR || path.join(os.tmpdir(), "ocx") : path.join(env.TEMP || env.TMP || os.tmpdir(), "opencode"),
    db: env.OPENCODE_DB || path.join(data, dbName),
    cliConfig: path.join(config, "cli.json"),
  }
}

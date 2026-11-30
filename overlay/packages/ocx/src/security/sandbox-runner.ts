import path from "node:path"
import { OcxError } from "../util/errors.js"
import { run, type RunOptions, type RunResult } from "../util/process.js"

export type SandboxBackend = {
  readonly name: "bubblewrap" | "sandbox-exec"
  readonly path: string
}

export type SandboxOptions = {
  readonly root: string
  readonly allowNetwork?: boolean
  readonly readOnly?: boolean
}

/** Detect only a backend that can be used to wrap a child. This is not proof of isolation until exercised. */
export function detectSandbox(platform = process.platform): SandboxBackend | undefined {
  if (platform === "linux") {
    const path = Bun.which("bwrap")
    return path ? { name: "bubblewrap", path } : undefined
  }
  if (platform === "darwin") {
    const path = Bun.which("sandbox-exec")
    return path ? { name: "sandbox-exec", path } : undefined
  }
  return undefined
}

export function sandboxCommand(backend: SandboxBackend, command: string, args: readonly string[], options: SandboxOptions) {
  const root = path.resolve(options.root)
  if (backend.name === "bubblewrap") {
    return [
      backend.path,
      "--die-with-parent",
      "--new-session",
      "--unshare-all",
      ...(options.allowNetwork ? ["--share-net"] : []),
      "--ro-bind", "/", "/",
      ...(options.readOnly ? [] : ["--bind", root, root]),
      "--dev", "/dev",
      "--proc", "/proc",
      "--chdir", root,
      "--",
      command,
      ...args,
    ]
  }
  const profile = `(version 1)(allow default)(deny network*)(deny file-write* (subpath "/"))(allow file-write* (subpath ${JSON.stringify(root)}))`
  return [backend.path, "-p", profile, command, ...args]
}

export function requireSandbox(options: SandboxOptions, platform = process.platform): SandboxBackend {
  const backend = detectSandbox(platform)
  if (!backend) throw new OcxError("sandbox-unavailable", "no verified OS sandbox backend is available; refusing high-risk host execution", 4)
  return backend
}

/** Run under an OS sandbox; never falls back to the unrestricted host. */
export async function runSandboxed(command: string, args: readonly string[], options: SandboxOptions & RunOptions = { root: process.cwd() }): Promise<RunResult> {
  const backend = requireSandbox(options)
  const wrapped = sandboxCommand(backend, command, args, options)
  return run(wrapped[0]!, wrapped.slice(1), options)
}

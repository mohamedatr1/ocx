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
      "--cap-drop", "ALL",
      ...(options.allowNetwork ? ["--share-net"] : []),
      // Do not expose the whole host filesystem: only runtime/system paths are
      // read-only, the approved workspace is mounted at its real path, and
      // temporary storage is private to the sandbox.
      "--ro-bind", "/usr", "/usr",
      "--ro-bind", "/bin", "/bin",
      "--ro-bind", "/sbin", "/sbin",
      "--ro-bind", "/lib", "/lib",
      "--ro-bind", "/lib64", "/lib64",
      "--ro-bind", "/etc", "/etc",
      "--proc", "/proc",
      "--dev", "/dev",
      "--tmpfs", "/tmp",
      "--tmpfs", "/run",
      ...(options.readOnly ? [] : ["--bind", root, root]),
      "--chdir", root,
      "--",
      command,
      ...args,
    ]
  }
  const writes = options.readOnly ? "" : `(allow file-write* (subpath ${JSON.stringify(root)}))`
  const network = options.allowNetwork ? "(allow network*)" : "(deny network*)"
  const profile = [
    "(version 1)",
    "(deny default)",
    "(allow process*)",
    "(allow sysctl-read)",
    "(allow mach-lookup)",
    network,
    "(allow file-read-metadata)",
    `(allow file-read* (subpath ${JSON.stringify(root)}) (subpath "/usr") (subpath "/System") (subpath "/Library") (subpath "/bin") (subpath "/sbin") (subpath "/private/tmp") (subpath "/tmp"))`,
    writes,
    `(allow file-write* (subpath "/private/tmp") (subpath "/tmp"))`,
  ].join("")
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

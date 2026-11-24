import { run, which } from "../util/process.js"

export type SandboxStatus = "verified" | "unavailable" | "misconfigured" | "not-requested"

export type SandboxReport = {
  readonly status: SandboxStatus
  readonly backend?: string
  readonly detail: string
  readonly candidates: { name: string; path: string; supported: boolean; note: string }[]
  readonly notes: string[]
}

export async function inspectSandbox(options: { verify?: boolean } = {}): Promise<SandboxReport> {
  const candidates: SandboxReport["candidates"] = []
  const notes: string[] = []
  const add = (name: string, command: string, supported: boolean, note: string) => {
    const found = which(command)
    candidates.push({ name, path: found ?? command, supported, note: found ? note : `not found on PATH` })
    return found
  }

  const bwrap = add("bubblewrap", "bwrap", process.platform === "linux", "Linux namespace isolation")
  const podman = add("podman", "podman", process.platform !== "win32", "container isolation; not verified without a probe")
  const docker = add("docker", "docker", process.platform !== "win32", "container isolation; daemon access is privileged")
  const wsl = process.platform === "win32" ? add("wsl", "wsl.exe", true, "Windows Subsystem for Linux; guest isolation, not a Windows sandbox") : undefined

  if (!options.verify) {
    return {
      status: "not-requested",
      detail: "isolation was not requested; OCX does not sandbox the agent by default",
      candidates,
      notes: ["Use --verify to test an available backend. Detection alone is not proof of isolation."],
    }
  }

  if (process.platform === "linux" && bwrap) {
    const probe = await run(bwrap, ["--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--unshare-all", "--die-with-parent", "true"], {
      timeoutMs: 15_000,
    })
    if (probe.code === 0) {
      return {
        status: "misconfigured",
        backend: "bubblewrap",
        detail: "bubblewrap probe succeeded, but OCX does not launch the agent inside it; isolation is not enforced",
        candidates,
        notes,
      }
    }
    return {
      status: "misconfigured",
      backend: "bubblewrap",
      detail: `bubblewrap probe failed with exit ${probe.code}`,
      candidates,
      notes,
    }
  }

  if (podman) {
    const probe = await run(podman, ["info", "--format", "json"], { timeoutMs: 20_000 })
    if (probe.code === 0) {
      notes.push("podman is available, but no container was run; isolation is not verified")
      return { status: "misconfigured", backend: "podman", detail: "podman responds, but the backend was not exercised", candidates, notes }
    }
    notes.push("podman is installed but not usable (rootless setup or daemon problem)")
    return { status: "misconfigured", backend: "podman", detail: "podman probe failed", candidates, notes }
  }

  if (wsl) {
    const probe = await run(wsl, ["--status"], { timeoutMs: 15_000 })
    notes.push(probe.code === 0 ? "WSL is available; it isolates a Linux guest, not your Windows files" : "WSL is present but not ready")
    return { status: "misconfigured", backend: "wsl", detail: "WSL guest isolation is not an OCX-verified sandbox", candidates, notes }
  }

  if (docker) {
    notes.push("docker is available, but container execution requires a reviewed image and explicit invocation")
    return { status: "misconfigured", backend: "docker", detail: "docker was detected but not exercised", candidates, notes }
  }

  return {
    status: "unavailable",
    detail: "no supported isolation backend is available on this host",
    candidates,
    notes,
  }
}

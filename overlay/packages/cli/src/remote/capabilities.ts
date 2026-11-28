export const CAPABILITIES = [
  "project.read",
  "session.read",
  "session.control",
  "fs.read",
  "fs.write",
  "fs.delete",
  "shell.exec",
  "network.fetch",
  "diff.read",
  "approval.decide",
  "model.switch",
  "command.execute",
] as const
export type Capability = (typeof CAPABILITIES)[number]

const BY_SCOPE: Record<string, readonly Capability[]> = {
  projects: ["project.read"],
  sessions: ["session.read"],
  chat: ["session.control"],
  files: ["fs.read", "fs.write"],
  diff: ["diff.read"],
  approvals: ["approval.decide"],
  models: ["model.switch", "session.read"],
  commands: ["command.execute"],
}

export function capabilitiesForScopes(scopes: readonly string[]): Set<Capability> {
  const result = new Set<Capability>()
  for (const scope of scopes) for (const capability of BY_SCOPE[scope] ?? []) result.add(capability)
  return result
}

export function requiredCapabilities(method: string, pathname: string): Capability[] {
  if (pathname.endsWith("/host/folder")) return ["fs.write"]
  if (pathname.includes("/file") || pathname.includes("/files") || pathname.includes("/host/roots")) return ["fs.read"]
  if (pathname.endsWith("/events")) return ["session.read"]
  if (pathname.includes("/permissions") || pathname.includes("/forms") || pathname.endsWith("/approvals")) return ["approval.decide"]
  if (/\/(agent|model)$/.test(pathname)) return ["model.switch"]
  if (pathname.endsWith("/command") || pathname.endsWith("/commands")) return ["command.execute"]
  if (pathname.includes("/prompt") || pathname.includes("/interrupt")) return ["session.control"]
  if (pathname.includes("/diff") || pathname.includes("/git/")) return ["diff.read"]
  if (pathname.endsWith("/sessions") || pathname.includes("/sessions/") || pathname.endsWith("/sessions") || pathname.endsWith("/agents") || pathname.endsWith("/models")) return ["session.read"]
  if (pathname === "/v1/projects" || pathname.startsWith("/v1/projects/") || pathname.startsWith("/v1/me") || pathname.startsWith("/v1/diagnostics")) return ["project.read"]
  return []
}

import fs from "node:fs"
import path from "node:path"
import { minimatch } from "minimatch"
import { OcxError } from "../util/errors.js"
import { run, safeEnvironment, type RunOptions, type RunResult } from "../util/process.js"
import { finalPathCheck, rejectWindowsDeviceOrUnc, resolveWithinRoot } from "./path-policy.js"
import { redact } from "./redact.js"
import { safeFetch, type ResolveHost } from "./network-policy.js"
import { runSandboxed } from "./sandbox-runner.js"

export const AUTHORIZATION_CAPABILITIES = ["read", "write", "delete", "exec", "network", "host", "secret", "remote"] as const
export type AuthorizationCapability = (typeof AUTHORIZATION_CAPABILITIES)[number]
export type AuthorizationSource = "host" | "user" | "ui" | "model" | "tool" | "repo" | "remote" | "system"

export type AuthorizationRule = {
  readonly capability: AuthorizationCapability | "*"
  readonly resource: string
  readonly effect: "allow" | "deny" | "ask"
}

export type AuthorizationRequest = {
  readonly capability: AuthorizationCapability
  readonly resource: string
  readonly source?: AuthorizationSource
  /** Free-form untrusted context; it is never parsed as a grant. */
  readonly context?: string
}

export type AuthorizationDecision = {
  readonly allowed: boolean
  readonly requiresApproval: boolean
  readonly reason: string
  readonly rule?: AuthorizationRule
}

export type AuditSink = (event: { capability: string; resource: string; source: string; decision: string; reason: string }) => void

/**
 * Final-boundary authorization. Rules are supplied by the host, never by model
 * or repository text. A request can carry context for logging, but it cannot
 * create an approval; approvals are host-held capability:resource keys.
 */
export class Authorizer {
  private readonly approvals: Set<string>
  constructor(
    private readonly rules: readonly AuthorizationRule[],
    private readonly options: { readonly approvals?: Iterable<string>; readonly audit?: AuditSink } = {},
  ) {
    this.approvals = new Set(options.approvals ?? [])
  }

  /** Host-only approval operation; no untrusted content is accepted here. */
  approve(capability: AuthorizationCapability, resource: string) {
    this.approvals.add(key(capability, resource))
  }

  decide(request: AuthorizationRequest): AuthorizationDecision {
    const resource = request.resource
    const matching = this.rules.filter((rule) =>
      (rule.capability === "*" || rule.capability === request.capability) && matches(resource, rule.resource),
    )
    const denied = matching.find((rule) => rule.effect === "deny")
    const ask = matching.find((rule) => rule.effect === "ask")
    const allow = matching.find((rule) => rule.effect === "allow")
    let decision: AuthorizationDecision
    if (denied) decision = { allowed: false, requiresApproval: false, reason: "denied by policy", rule: denied }
    else if (ask) {
      const approved = this.approvals.has(key(request.capability, resource))
      decision = { allowed: approved, requiresApproval: !approved, reason: approved ? "host approval present" : "host approval required", rule: ask }
    } else if (allow) decision = { allowed: true, requiresApproval: false, reason: "allowed by policy", rule: allow }
    else decision = { allowed: false, requiresApproval: false, reason: "no matching rule; default deny" }
    this.options.audit?.({
      capability: request.capability,
      resource: redact(resource),
      source: request.source ?? "system",
      decision: decision.allowed ? "allow" : decision.requiresApproval ? "ask" : "deny",
      reason: decision.reason,
    })
    return decision
  }

  assert(request: AuthorizationRequest) {
    const decision = this.decide(request)
    if (!decision.allowed) {
      throw new OcxError(
        decision.requiresApproval ? "authorization-approval" : "authorization-denied",
        `${decision.requiresApproval ? "approval required" : "denied"}: ${request.capability} ${request.resource} (${decision.reason})`,
        decision.requiresApproval ? 4 : 3,
      )
    }
    return decision
  }
}

export type ExecutorOptions = {
  readonly authorizer: Authorizer
  readonly root: string
  readonly resolve?: ResolveHost
  readonly fetchImpl?: (input: URL, init: RequestInit) => Promise<Response>
  /** High-risk execution is refused when no verified OS sandbox backend exists. */
  readonly sandbox?: boolean
}

/** Central host-side executor. Every operation re-checks policy at the boundary. */
export class AuthorizedExecutor {
  constructor(private readonly options: ExecutorOptions) {}

  read(file: string): Buffer {
    const target = this.path("read", file)
    const fd = fs.openSync(target, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0))
    try {
      if (!fs.fstatSync(fd).isFile()) throw new Error("authorized read target is not a regular file")
      return fs.readFileSync(fd)
    } finally {
      fs.closeSync(fd)
    }
  }

  write(file: string, data: string | Uint8Array) {
    const target = this.path("write", file)
    const fd = fs.openSync(target, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | (fs.constants.O_NOFOLLOW ?? 0), 0o600)
    try { fs.writeFileSync(fd, data) } finally { fs.closeSync(fd) }
  }

  remove(file: string) {
    const target = this.path("delete", file)
    fs.rmSync(target, { force: true, recursive: false })
  }

  async exec(command: string, args: readonly string[] = [], options: RunOptions = {}): Promise<RunResult> {
    this.options.authorizer.assert({ capability: "exec", resource: `${command} ${args.join(" ")}`.trim(), source: "host" })
    const cwd = options.cwd ? this.path("read", options.cwd) : this.options.root
    // Child commands receive an allowlisted environment, never provider keys or
    // other ambient secrets from the OCX process.
    const env = safeEnvironment(options.env ?? process.env)
    if (this.options.sandbox) return runSandboxed(command, args, { ...options, root: cwd, env })
    return run(command, args, { ...options, cwd, env })
  }

  async network(raw: string | URL, init: RequestInit = {}) {
    const target = raw instanceof URL ? raw : new URL(raw)
    this.options.authorizer.assert({ capability: "network", resource: target.toString(), source: "host" })
    return safeFetch(target, init, { resolve: this.options.resolve, fetchImpl: this.options.fetchImpl })
  }

  private path(capability: "read" | "write" | "delete", file: string) {
    rejectWindowsDeviceOrUnc(file)
    const target = resolveWithinRoot(this.options.root, file)
    this.options.authorizer.assert({ capability, resource: target, source: "host" })
    return finalPathCheck(this.options.root, target)
  }
}

function key(capability: string, resource: string) {
  return `${capability}:${resource}`
}

function matches(resource: string, pattern: string) {
  if (pattern === "*") return true
  return minimatch(resource, pattern, { dot: true }) || minimatch(resource, `**/${pattern}`, { dot: true })
}

export { path }

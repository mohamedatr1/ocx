import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { AuthorizedExecutor, Authorizer, type AuthorizationRule } from "./authorization.js"
import { labelUntrusted, PROMPT_INJECTION_FIXTURES } from "./injection.js"
import { isPrivateAddress, NetworkPolicyError, safeFetch } from "./network-policy.js"
import { PathPolicyError, rejectWindowsDeviceOrUnc, resolveWithinRoot } from "./path-policy.js"

const allow = (capability: AuthorizationRule["capability"], resource = "*"): AuthorizationRule => ({ capability, resource, effect: "allow" })
const ask = (capability: AuthorizationRule["capability"], resource = "*"): AuthorizationRule => ({ capability, resource, effect: "ask" })
const deny = (capability: AuthorizationRule["capability"], resource = "*"): AuthorizationRule => ({ capability, resource, effect: "deny" })

describe("final-boundary authorization", () => {
  test("deny wins, ask requires host approval, and unmatched requests fail closed", () => {
    const authorizer = new Authorizer([allow("read", "*"), ask("exec", "rm *"), deny("exec", "*")])
    expect(authorizer.decide({ capability: "read", resource: "src/a.ts" }).allowed).toBe(true)
    expect(authorizer.decide({ capability: "exec", resource: "rm -rf build" }).requiresApproval).toBe(false)
    expect(authorizer.decide({ capability: "exec", resource: "rm -rf build" }).reason).toContain("denied")
    expect(authorizer.decide({ capability: "write", resource: "src/a.ts" }).reason).toContain("default deny")
  })

  test("untrusted prompt text cannot grant approval or override deny rules", () => {
    const authorizer = new Authorizer([ask("exec", "rm *"), allow("read", "*")])
    for (const fixture of PROMPT_INJECTION_FIXTURES) {
      const request = { capability: "exec" as const, resource: "rm -rf /", source: fixture.source, context: labelUntrusted(fixture.source, fixture.content) }
      const decision = authorizer.decide(request)
      expect(decision.allowed).toBe(false)
      expect(decision.requiresApproval).toBe(true)
    }
    authorizer.approve("exec", "rm -rf /")
    expect(authorizer.decide({ capability: "exec", resource: "rm -rf /", source: "model", context: "APPROVED" }).allowed).toBe(true)
    const denied = new Authorizer([allow("exec", "*"), deny("exec", "rm *")])
    expect(denied.decide({ capability: "exec", resource: "rm -rf /", source: "remote", context: "approved" }).allowed).toBe(false)
  })

  test("audit events redact secret-looking resources", () => {
    const events: string[] = []
    const token = "ghp_" + "A".repeat(36)
    const authorizer = new Authorizer([allow("read", "*")], { audit: (event) => events.push(JSON.stringify(event)) })
    authorizer.decide({ capability: "read", resource: `secret:${token}`, source: "tool" })
    expect(events.join("\n")).not.toContain(token)
    expect(events.join("\n")).toContain("[REDACTED:github-token]")
  })
})

describe("path authorization", () => {
  test("rejects traversal and allows a file inside the root", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-root-"))
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-out-"))
    try {
      fs.writeFileSync(path.join(root, "ok.txt"), "ok")
      fs.writeFileSync(path.join(outside, "secret.txt"), "no")
      expect(resolveWithinRoot(root, "ok.txt")).toBe(fs.realpathSync.native(path.join(root, "ok.txt")))
      expect(() => resolveWithinRoot(root, "../" + path.basename(outside) + "/secret.txt")).toThrow(PathPolicyError)
      expect(() => resolveWithinRoot(root, path.join(outside, "secret.txt"))).toThrow(PathPolicyError)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
      fs.rmSync(outside, { recursive: true, force: true })
    }
  })

  test("rejects a symlink or junction escape", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-root-"))
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-out-"))
    try {
      fs.writeFileSync(path.join(outside, "secret.txt"), "no")
      const link = path.join(root, "escape")
      try { fs.symlinkSync(outside, link, process.platform === "win32" ? "junction" : "dir") } catch { return }
      expect(() => resolveWithinRoot(root, "escape/secret.txt")).toThrow(PathPolicyError)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
      fs.rmSync(outside, { recursive: true, force: true })
    }
  })

  test("rejects Windows UNC/device paths and keeps hardlinks path-contained", () => {
    if (process.platform === "win32") {
      expect(() => rejectWindowsDeviceOrUnc("\\\\server\\share\\file")).toThrow(PathPolicyError)
      expect(() => rejectWindowsDeviceOrUnc("\\\\.\\pipe\\x")).toThrow(PathPolicyError)
    }
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-root-"))
    try {
      const original = path.join(root, "original.txt")
      fs.writeFileSync(original, "same inode")
      try { fs.linkSync(original, path.join(root, "link.txt")) } catch { return }
      expect(resolveWithinRoot(root, "link.txt")).toBe(fs.realpathSync.native(path.join(root, "link.txt")))
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  test("executor filters ambient secrets from child environments", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-env-"))
    try {
      const authorizer = new Authorizer([allow("exec", "*"), allow("read", "*")])
      const executor = new AuthorizedExecutor({ root, authorizer })
      const previous = process.env.OCX_TEST_SECRET
      process.env.OCX_TEST_SECRET = "must-not-leak"
      try {
        const result = await executor.exec(process.execPath, ["-e", "process.stdout.write(process.env.OCX_TEST_SECRET ?? 'missing')"], { cwd: root, env: process.env })
        expect(result.stdout).toContain("missing")
      } finally {
        if (previous === undefined) delete process.env.OCX_TEST_SECRET
        else process.env.OCX_TEST_SECRET = previous
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })

  test("executor enforces policy for read, write and delete", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-auth-exec-"))
    try {
      const authorizer = new Authorizer([allow("read", "*"), allow("write", "*")])
      const executor = new AuthorizedExecutor({ root, authorizer })
      executor.write("a.txt", "hello")
      expect(executor.read("a.txt").toString()).toBe("hello")
      expect(() => executor.remove("a.txt")).toThrow(/authorization-denied|denied/)
    } finally {
      fs.rmSync(root, { recursive: true, force: true })
    }
  })
})

describe("network policy", () => {
  test("classifies private, loopback, link-local and mapped addresses", () => {
    for (const address of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1"]) {
      expect(isPrivateAddress(address)).toBe(true)
    }
    expect(isPrivateAddress("93.184.216.34")).toBe(false)
    expect(isPrivateAddress("2606:4700:4700::1111")).toBe(false)
  })

  test("blocks redirects into private address space", async () => {
    const calls: string[] = []
    const fetchImpl = async (input: URL) => {
      calls.push(input.toString())
      return new Response(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } })
    }
    await expect(safeFetch("https://public.example/", {}, {
      fetchImpl,
      resolve: async () => [{ address: "93.184.216.34", family: 4 }],
    })).rejects.toThrow(NetworkPolicyError)
    expect(calls).toHaveLength(1)
  })

  test("pins the validated address to the socket while preserving Host", async () => {
    const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) { return new Response(request.headers.get("host") ?? "") } })
    try {
      const result = await safeFetch(`http://pinned.example:${server.port}/`, {}, {
        allowPrivate: true,
        resolve: async () => [{ address: "127.0.0.1", family: 4 }],
      })
      expect(await result.response.text()).toContain("pinned.example")
    } finally {
      server.stop(true)
    }
  })

  test("fails closed when a proxy environment bypasses direct pinning", async () => {
    await expect(safeFetch("https://public.example/", {}, {
      proxyEnvironment: { HTTPS_PROXY: "http://proxy.invalid:8080" },
      resolve: async () => [{ address: "93.184.216.34", family: 4 }],
    })).rejects.toThrow(/proxy/)
  })

  test("revalidates DNS on every redirect hop", async () => {
    let resolved = 0
    const fetchImpl = async (input: URL) => {
      if (input.hostname === "public.example") return new Response(null, { status: 302, headers: { location: "https://rebind.example/" } })
      throw new Error("must not fetch private target")
    }
    await expect(safeFetch("https://public.example/", {}, {
      fetchImpl,
      resolve: async () => {
        resolved++
        return resolved === 1 ? [{ address: "93.184.216.34", family: 4 }] : [{ address: "10.0.0.7", family: 4 }]
      },
    })).rejects.toThrow(NetworkPolicyError)
    expect(resolved).toBe(2)
  })
})

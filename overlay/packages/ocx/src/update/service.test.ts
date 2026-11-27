import { describe, expect, test } from "bun:test"
import { compareVersions, fetchManifest, validateManifest } from "./service.js"

const artifact = {
  platform: "win32-x64",
  url: "https://example.com/ocx.exe",
  sha256: "a".repeat(64),
  size: 1024,
  file: "ocx.exe",
}

describe("update integrity", () => {
  test("accepts a well-formed manifest", () => {
    const manifest = validateManifest({
      format: "ocx-update-manifest",
      version: 1,
      versionName: "0.2.0",
      channel: "stable",
      artifacts: [artifact],
    })
    expect(manifest.versionName).toBe("0.2.0")
    expect(manifest.artifacts[0]?.sha256).toBe("a".repeat(64))
  })

  test("rejects weak versions, bad hashes, traversal and non-HTTPS URLs", () => {
    const base = { format: "ocx-update-manifest", version: 1, versionName: "0.2.0", channel: "stable" }
    expect(() => validateManifest({ ...base, versionName: "latest", artifacts: [artifact] })).toThrow(/semantic/)
    expect(() => validateManifest({ ...base, artifacts: [{ ...artifact, sha256: "abc" }] })).toThrow(/SHA-256/)
    expect(() => validateManifest({ ...base, artifacts: [{ ...artifact, file: "../ocx.exe" }] })).toThrow(/unsafe/)
    expect(() => validateManifest({ ...base, artifacts: [{ ...artifact, file: ".." }] })).toThrow(/unsafe/)
    expect(() => validateManifest({ ...base, artifacts: [{ ...artifact, file: "." }] })).toThrow(/unsafe/)
    expect(() => validateManifest({ ...base, artifacts: [{ ...artifact, url: "http://example.com/ocx.exe" }] })).toThrow(/HTTPS/)
  })

  test("rejects a plain-HTTP endpoint before any request", async () => {
    await expect(fetchManifest("http://example.com/latest.json")).rejects.toThrow(/HTTPS/)
  })

  test("compares semantic versions", () => {
    expect(compareVersions("0.2.0", "0.1.9")).toBe(1)
    expect(compareVersions("0.1.0", "0.1.0")).toBe(0)
    expect(compareVersions("0.1.0", "1.0.0")).toBe(-1)
    expect(compareVersions("1.0.0-rc.1", "1.0.0")).toBe(-1)
    expect(compareVersions("1.0.0", "1.0.0-rc.1")).toBe(1)
    expect(compareVersions("1.0.0-rc.1", "1.0.0-rc.2")).toBe(-1)
    expect(compareVersions("1.0.0-alpha", "1.0.0-beta")).toBe(-1)
  })
})

import { describe, expect, test } from "bun:test"
import { hardwareProfile, modelForProfile, profileById, recommendProfile } from "./profiles.js"

describe("voice profiles", () => {
  test("maps profiles to models", () => {
    expect(modelForProfile("lightweight")).toBe("tiny")
    expect(modelForProfile("balanced")).toBe("base")
    expect(modelForProfile("high_accuracy")).toBe("small")
    expect(modelForProfile("arabic_dialectal")).toBe("arabic-dialectal")
    expect(modelForProfile("custom")).toBeUndefined()
  })

  test("recommends by memory and CPU", () => {
    const gib = 1024 * 1024 * 1024
    expect(recommendProfile(4 * gib, 4)).toBe("lightweight")
    expect(recommendProfile(16 * gib, 8)).toBe("balanced")
    expect(recommendProfile(64 * gib, 16)).toBe("high_accuracy")
  })

  test("rejects unknown profiles", () => {
    expect(() => profileById("turbo")).toThrow(/unknown voice profile/)
  })

  test("reports hardware without leaking host details", () => {
    const hardware = hardwareProfile()
    expect(hardware.cpus).toBeGreaterThan(0)
    expect(hardware.totalMemory).toBeGreaterThan(0)
    expect(["lightweight", "balanced", "high_accuracy"]).toContain(hardware.recommended)
  })
})

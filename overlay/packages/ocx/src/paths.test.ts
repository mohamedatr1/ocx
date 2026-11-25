import path from "node:path"
import { describe, expect, test } from "bun:test"
import { opencodePaths, resolvePaths } from "./paths.js"

describe("path isolation", () => {
  test("uses the ocx namespace and XDG defaults", () => {
    const paths = resolvePaths({ HOME: "C:\\Users\\test" } as Record<string, string>, "C:\\Users\\test")
    expect(paths.config.endsWith("ocx")).toBe(true)
    expect(paths.data.endsWith("ocx")).toBe(true)
    expect(paths.config).not.toContain("opencode")
    expect(paths.data).not.toContain("opencode")
  })

  test("honors explicit OCX overrides", () => {
    const paths = resolvePaths(
      {
        OCX_DATA_DIR: "D:\\data",
        OCX_CONFIG_DIR: "D:\\config",
        OCX_STATE_DIR: "D:\\state",
        OCX_CACHE_DIR: "D:\\cache",
        OCX_TMP_DIR: "D:\\tmp",
        OCX_DB: "D:\\db.sqlite",
      },
      "C:\\Users\\test",
    )
    expect(paths.data).toBe("D:\\data")
    expect(paths.config).toBe("D:\\config")
    expect(paths.state).toBe("D:\\state")
    expect(paths.cache).toBe("D:\\cache")
    expect(paths.tmp).toBe("D:\\tmp")
    expect(paths.db).toBe("D:\\db.sqlite")
  })

  test("does not redirect OpenCode paths globally", () => {
    const paths = opencodePaths({ OPENCODE_CONFIG_DIR: "D:\\oc-config" }, "C:\\Users\\test")
    expect(paths.config).toBe("D:\\oc-config")
    expect(paths.cliConfig).toBe(path.join("D:\\oc-config", "cli.json"))
    expect(paths.db).toContain("opencode")
    expect(paths.db).not.toContain("ocx")
  })

  test("uses a channel-suffixed database for non-stable channels", () => {
    const paths = opencodePaths({ OPENCODE_CHANNEL: "canary" }, "C:\\Users\\test")
    expect(paths.db).toContain("opencode-canary.db")
    const stable = opencodePaths({ OPENCODE_CHANNEL: "latest" }, "C:\\Users\\test")
    expect(stable.db).toContain("opencode.db")
    expect(stable.db).not.toContain("opencode-latest.db")
  })
})

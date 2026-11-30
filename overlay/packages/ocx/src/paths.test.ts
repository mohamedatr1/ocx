import { expect, test } from "bun:test"
import { opencodePaths, resolvePaths } from "./paths.js"

test("isolates the upstream engine paths from OpenCode", () => {
  const env = { OCX_ISOLATED: "1", XDG_DATA_HOME: "/tmp/xdg-data", XDG_CONFIG_HOME: "/tmp/xdg-config", XDG_STATE_HOME: "/tmp/xdg-state", XDG_CACHE_HOME: "/tmp/xdg-cache", OCX_TMP_DIR: "/tmp/ocx-tmp" }
  const paths = opencodePaths(env, "/home/test")
  expect(paths.data.replaceAll("\\", "/")).toEndWith("/ocx")
  expect(paths.config.replaceAll("\\", "/")).toEndWith("/ocx")
  expect(paths.state.replaceAll("\\", "/")).toEndWith("/ocx")
  expect(paths.cache.replaceAll("\\", "/")).toEndWith("/ocx")
  expect(paths.tmp).toBe("/tmp/ocx-tmp")
  expect(opencodePaths({}, "/home/test").data.replaceAll("\\", "/")).toEndWith("/opencode")
})

test("OCX-specific roots remain distinct", () => {
  const paths = resolvePaths({ OCX_HOME: "/tmp/ocx-home", OCX_ISOLATED: "1" }, "/home/test")
  expect(paths.data).toContain("ocx")
  expect(paths.config).toContain("ocx")
})

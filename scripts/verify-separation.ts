#!/usr/bin/env bun
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const upstream = path.join(root, "upstream")
const lock = JSON.parse(fs.readFileSync(path.join(root, "upstream.lock"), "utf8")) as {
  upstream: { commit: string }
}

if (!fs.existsSync(upstream)) {
  console.log("upstream/ is not checked out; separation check only validated overlay files and patches")
} else {
  const head = Bun.spawnSync({ cmd: ["git", "rev-parse", "HEAD"], cwd: upstream, stdout: "pipe" })
  if (head.stdout.toString().trim() !== lock.upstream.commit) throw new Error("upstream/ is not at the pinned commit")
}

const allowed = new Set([
  "package.json",
  "packages/app/package.json",
  "packages/cli/package.json",
  "packages/data/app/package.json",
  "packages/desktop/package.json",
  "packages/stories/package.json",
  "patches/vite@8.2.4.patch",
  "patches/vite@8.2.6.patch",
  "services/site/package.json",
  "packages/cli/script/build.ts",
  "packages/cli/src/commands/commands.ts",
  "packages/cli/src/index.ts",
  "packages/cli/src/commands/handlers/default.ts",
  "packages/cli/src/services/service-config.ts",
  "packages/util/src/global-roots.ts",
  "packages/core/src/models-dev.ts",
  "packages/core/src/plugin/internal.ts",
  "packages/tui/src/app.tsx",
  "packages/tui/src/util/presentation.ts",
  "packages/tui/src/theme/assets/v2/opencode.json",
  "packages/tui/src/config/keybind.ts",
  "packages/tui/src/logo.ts",
  "packages/tui/src/plugin/context.tsx",
  "packages/tui/test/fixture/app.ts",
  "script/check-greys.ts",
])

for (const patch of fs.readdirSync(path.join(root, "patches")).filter((name) => name.endsWith(".patch"))) {
  const text = fs.readFileSync(path.join(root, "patches", patch), "utf8")
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("diff --git ")) continue
    const file = line.slice("diff --git a/".length).split(" b/")[0]
    if (!file || !allowed.has(file)) throw new Error(`${patch} changes an unapproved upstream file: ${file}`)
  }
}

if (fs.existsSync(path.join(root, "overlay/packages/cli/src/index.ts"))) {
  throw new Error("upstream CLI index must be patched, not replaced by an overlay file")
}

if (fs.existsSync(upstream)) {
  const trackedResult = Bun.spawnSync({ cmd: ["git", "ls-files", "-z"], cwd: upstream, stdout: "pipe" })
  if (trackedResult.exitCode !== 0) throw new Error("could not list upstream tracked files")
  const tracked = new Set(trackedResult.stdout.toString().split("\0").filter(Boolean))
  // The lockfile is replaced intentionally so the OCX workspace and patched
  // package metadata resolve consistently; every other upstream file must be
  // changed through a reviewable patch.
  const allowedShadow = new Set(["bun.lock"])
  const overlayRoot = path.join(root, "overlay")
  const walk = (directory: string): string[] => {
    const entries = fs.readdirSync(directory, { withFileTypes: true })
    return entries.flatMap((entry) => {
      const absolute = path.join(directory, entry.name)
      return entry.isDirectory() ? walk(absolute) : [absolute]
    })
  }
  for (const file of walk(overlayRoot)) {
    const relative = path.relative(overlayRoot, file).replaceAll("\\", "/")
    if (tracked.has(relative) && !allowedShadow.has(relative)) {
      throw new Error(`overlay file shadows an upstream tracked file: ${relative}`)
    }
  }
}

console.log("separation check passed")

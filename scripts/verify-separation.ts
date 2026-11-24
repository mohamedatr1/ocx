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
  "packages/cli/package.json",
  "packages/cli/script/build.ts",
  "packages/cli/src/commands/commands.ts",
  "packages/cli/src/index.ts",
  "packages/cli/src/commands/handlers/default.ts",
  "packages/core/src/models-dev.ts",
  "packages/tui/src/app.tsx",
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
console.log("separation check passed")

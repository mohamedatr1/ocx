import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, expect, test } from "bun:test"
import { changedFiles } from "./git.js"

const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-git-changed-"))
const git = (...args: string[]) => {
  const result = Bun.spawnSync({ cmd: ["git", ...args], cwd: root, stdout: "pipe", stderr: "pipe" })
  if (result.exitCode !== 0) throw new Error(result.stderr.toString())
}
git("init", "-q")
git("config", "user.email", "test@example.com")
git("config", "user.name", "OCX Test")
fs.writeFileSync(path.join(root, "removed.ts"), "export const removed = true\n")
git("add", "removed.ts")
git("commit", "-qm", "initial")
fs.rmSync(path.join(root, "removed.ts"))

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

test("changed files include tracked deletions for incremental watch", async () => {
  const changed = await changedFiles(root)
  expect(changed).toContain("removed.ts")
})

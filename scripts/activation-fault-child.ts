import { rebuildIndex } from "../overlay/packages/ocx/src/index/activation"
import { defaultConfig } from "../overlay/packages/ocx/src/config"

const [phase, root, repo, indexDb, backups, data, tmp] = process.argv.slice(2)
if (!phase || !root || !repo || !indexDb) throw new Error("phase, root, repo and indexDb are required")
const paths = { root, indexDb, backups, data, tmp } as Parameters<typeof rebuildIndex>[0]["paths"]
await rebuildIndex({
  paths,
  root: repo,
  config: defaultConfig(),
  fault: (current) => {
    if (current === phase) process.kill(process.pid, "SIGKILL")
  },
})

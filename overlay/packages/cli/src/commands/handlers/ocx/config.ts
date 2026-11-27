import { loadConfig, configPath, configExists, defaultConfig, saveConfig, updateConfig, validateConfig } from "@opencode/ocx/config"
import { resolvePaths } from "@opencode/ocx/paths"
import { OcxError } from "@opencode/ocx/util/errors"
import { confirm, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler } from "./_run"

export const show = ocxHandler(Ocx.config.commands.show, async (input) => {
  const paths = resolvePaths()
  const loaded = await loadConfig(paths)
  if (input.json) return printJson(loaded.config)
  heading("OCX configuration")
  field("File", loaded.exists ? loaded.path : `${configPath(paths)} (defaults, not created)`)
  line(JSON.stringify(loaded.config, null, 2))
})

export const get = ocxHandler(Ocx.config.commands.get, async (input) => {
  const paths = resolvePaths()
  const loaded = await loadConfig(paths)
  const value = input.key.split(".").reduce<unknown>((current, part) => {
    if (typeof current !== "object" || current === null) return undefined
    return (current as Record<string, unknown>)[part]
  }, loaded.config)
  if (value === undefined) throw new OcxError("config-key", `unknown config key: ${input.key}`, 2)
  if (input.json || typeof value === "object") printJson(value)
  else line(String(value))
})

export const set = ocxHandler(Ocx.config.commands.set, async (input) => {
  const paths = resolvePaths()
  let value: unknown = input.value
  try {
    value = JSON.parse(input.value)
  } catch {}
  await updateConfig(paths, (current) => {
    const next = structuredClone(current) as unknown as Record<string, unknown>
    const parts = input.key.split(".")
    let cursor = next
    for (const part of parts.slice(0, -1)) {
      const child = cursor[part]
      if (typeof child !== "object" || child === null || Array.isArray(child)) cursor[part] = {}
      cursor = cursor[part] as Record<string, unknown>
    }
    const last = parts.at(-1)
    if (!last) throw new OcxError("config-key", "config key is empty", 2)
    cursor[last] = value
    validateConfig(next, configPath(paths))
    return next as unknown as typeof current
  })
  if (input.json) printJson({ key: input.key, value })
  else line(`${input.key} = ${typeof value === "string" ? value : JSON.stringify(value)}`)
})

export const init = ocxHandler(Ocx.config.commands.init, async (input) => {
  const paths = resolvePaths()
  if (configExists(paths)) throw new OcxError("config-exists", `config already exists: ${configPath(paths)}`, 2)
  await saveConfig(paths, defaultConfig())
  if (input.json) printJson({ path: configPath(paths) })
  else line(`Created ${configPath(paths)}`)
})

export const reset = ocxHandler(Ocx.config.commands.reset, async (input) => {
  const paths = resolvePaths()
  if (!input.yes) {
    if (!(await confirm("Reset the OCX configuration to defaults?", false))) return
  }
  await saveConfig(paths, defaultConfig())
  if (input.json) printJson({ path: configPath(paths), reset: true })
  else line(`Reset ${configPath(paths)}`)
})

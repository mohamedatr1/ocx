import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Database } from "bun:sqlite"
import { parseJsonc } from "./util/json.js"
import { importCredentials, importOpencodeConfig, type OpencodeImportResult } from "./opencode-import.js"
import { resolvePaths, type OpencodePaths } from "./paths.js"

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-opencode-import-"))
  const paths = resolvePaths(
    {
      OCX_HOME: root,
      XDG_CONFIG_HOME: path.join(root, "xdg", "config"),
      XDG_DATA_HOME: path.join(root, "xdg", "data"),
      XDG_STATE_HOME: path.join(root, "xdg", "state"),
      XDG_CACHE_HOME: path.join(root, "xdg", "cache"),
    },
    root,
  )
  const source: OpencodePaths = {
    home: root,
    data: path.join(root, "opencode", "data"),
    config: path.join(root, "opencode", "config"),
    state: path.join(root, "opencode", "state"),
    cache: path.join(root, "opencode", "cache"),
    tmp: path.join(root, "opencode", "tmp"),
    db: path.join(root, "opencode", "data", "opencode.db"),
    cliConfig: path.join(root, "opencode", "config", "cli.json"),
  }
  fs.mkdirSync(source.config, { recursive: true })
  fs.mkdirSync(source.data, { recursive: true })
  return { root, paths, source }
}

function config(file: string) {
  return parseJsonc<Record<string, unknown>>(fs.readFileSync(file, "utf8"), file)
}

describe("OpenCode profile import", () => {
  test("copies config, rewrites relative paths and preserves provider settings", async () => {
    const { paths, source } = fixture()
    fs.writeFileSync(
      path.join(source.config, "opencode.jsonc"),
      `{
  // keep provider and model definitions
  "model": "opencode-go/step-5-preview-free",
  "plugin": ["./ECC/plugin.js", "oh-my-opencode-slim"],
  "plugins": ["./local/extra.js"],
  "skills": { "paths": ["./skills", "C:/absolute/skills"] },
  "instructions": ["./AGENTS.md"],
  "provider": { "apinex": { "models": { "m": {} } } }
}\n`,
    )
    fs.writeFileSync(path.join(source.config, "cli.json"), '{"theme":{"name":"aura"}}\n')
    fs.writeFileSync(path.join(source.config, "tui.json"), '{"plugin":["oh-my-opencode-slim"]}\n')
    fs.mkdirSync(path.join(source.config, "agent"))
    fs.writeFileSync(path.join(source.config, "agent", "reviewer.md"), "reviewer\n")
    fs.writeFileSync(
      path.join(source.data, "auth.json"),
      JSON.stringify({ "opencode-go": { type: "api", key: "test-key" } }),
    )

    const result: OpencodeImportResult = await importOpencodeConfig({ paths, source })
    expect(result.imported).toContain("opencode.jsonc")
    expect(result.imported).toContain("cli.json")
    expect(result.auth).toBe("copied")
    expect(result.directories).toContain("agent")

    const migrated = config(path.join(paths.config, "opencode.jsonc"))
    expect(migrated.model).toBe("opencode-go/step-5-preview-free")
    expect((migrated.provider as Record<string, unknown>).apinex).toBeDefined()
    expect((migrated.plugin as string[])[0]).toBe(path.join(source.config, "ECC", "plugin.js"))
    expect((migrated.plugin as string[])[1]).toBe("oh-my-opencode-slim")
    expect((migrated.plugins as string[])[0]).toBe(path.join(source.config, "local", "extra.js"))
    expect(((migrated.skills as { paths: string[] }).paths)[0]).toBe(path.join(source.config, "skills"))
    expect(((migrated.skills as { paths: string[] }).paths)[1]).toBe("C:/absolute/skills")
    expect((migrated.instructions as string[])[0]).toBe(path.join(source.config, "AGENTS.md"))
    expect(fs.readFileSync(path.join(paths.config, "agent", "reviewer.md"), "utf8")).toBe("reviewer\n")
    expect(fs.readFileSync(path.join(paths.data, "auth.json"), "utf8")).toContain("opencode-go")
  })

  test("does not overwrite existing OCX config, auth or agent files", async () => {
    const { paths, source } = fixture()
    fs.writeFileSync(path.join(source.config, "opencode.jsonc"), '{"model":"opencode-go/a"}\n')
    fs.writeFileSync(path.join(source.data, "auth.json"), '{"opencode-go":{"type":"api","key":"source"}}\n')
    fs.mkdirSync(paths.config, { recursive: true })
    fs.writeFileSync(path.join(paths.config, "opencode.jsonc"), '{"model":"ocx-owned"}\n')
    fs.mkdirSync(path.join(paths.config, "agent"), { recursive: true })
    fs.writeFileSync(path.join(paths.config, "agent", "local.md"), "local\n")
    fs.mkdirSync(paths.data, { recursive: true })
    fs.writeFileSync(path.join(paths.data, "auth.json"), '{"opencode":{"type":"api","key":"ocx"}}\n')

    const result = await importOpencodeConfig({ paths, source })
    expect(result.skipped).toContain("opencode.jsonc")
    expect(result.auth).toBe("present")
    expect(fs.readFileSync(path.join(paths.config, "opencode.jsonc"), "utf8")).toContain("ocx-owned")
    expect(fs.readFileSync(path.join(paths.data, "auth.json"), "utf8")).toContain('"ocx"')
  })

  test("copies missing credential rows without overwriting existing providers", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ocx-opencode-credentials-"))
    const sourceFile = path.join(root, "source.db")
    const targetFile = path.join(root, "target.db")
    const schema = "CREATE TABLE credential (id TEXT PRIMARY KEY, integration_id TEXT NOT NULL, label TEXT NOT NULL, value TEXT NOT NULL, time_created INTEGER NOT NULL, time_updated INTEGER NOT NULL)"
    const source = new Database(sourceFile)
    source.run(schema)
    source.run(
      "INSERT INTO credential VALUES ('a', 'opencode-go', 'OpenCode Go', '{\"type\":\"api\",\"key\":\"secret\"}', 1, 1), ('b', 'openrouter', 'API key', '{\"type\":\"api\",\"key\":\"secret\"}', 1, 1)",
    )
    source.close()
    const target = new Database(targetFile)
    target.run(schema)
    target.run("INSERT INTO credential VALUES ('c', 'opencode', 'Default', '{\"type\":\"api\",\"key\":\"existing\"}', 1, 1)")
    target.close()

    const result = importCredentials(sourceFile, targetFile)
    expect(result.status).toBe("copied")
    expect(result.providers).toEqual(expect.arrayContaining(["opencode", "opencode-go", "openrouter"]))
    const check = new Database(targetFile, { readonly: true })
    const providers = check.query("SELECT integration_id FROM credential ORDER BY integration_id").all() as Array<{ integration_id: string }>
    check.close()
    expect(providers.map((row) => row.integration_id)).toEqual(["opencode", "opencode-go", "openrouter"])
  })
})

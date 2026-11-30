// OCX entrypoint. Set isolation before loading modules that read global roots.
process.env.OCX_ISOLATED = "1"
process.env.OPENCODE_CLIENT ??= "ocx"

// The installer opts in once so a fresh OCX install inherits the existing
// OpenCode config and provider credentials without changing OpenCode itself.
if (process.env.OCX_IMPORT_OPENCODE === "1") {
  try {
    const { importOpencodeConfig } = await import("@opencode/ocx/opencode-import")
    const result = await importOpencodeConfig()
    if (process.env.OCX_IMPORT_OPENCODE_VERBOSE === "1") {
      console.error(
        `OCX imported OpenCode profile: config=${result.imported.length} auth=${result.auth} credentials=${result.credentials}`,
      )
      for (const error of result.errors) console.error(`OCX import: ${error}`)
    }
  } catch (cause) {
    if (process.env.OCX_IMPORT_OPENCODE_VERBOSE === "1") {
      console.error(`OCX OpenCode import failed: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  } finally {
    delete process.env.OCX_IMPORT_OPENCODE
  }
}

await import("./index")

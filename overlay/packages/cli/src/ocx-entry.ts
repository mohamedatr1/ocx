// OCX entrypoint. Set isolation before loading modules that read global roots.
process.env.OCX_ISOLATED = "1"
process.env.OPENCODE_CLIENT ??= "ocx"

// OCX ships its own release channel. Never let the embedded OpenCode updater
// check, notify about, or install OpenCode releases in an OCX process. Keep
// the native escape hatch (`ocx native ...`) on upstream behavior.
if (process.argv[2] !== "native") process.env.OPENCODE_DISABLE_AUTOUPDATE ??= "1"
const nativeOnlyCommand = process.argv[2] === "upgrade" || process.argv[2] === "uninstall"
if (nativeOnlyCommand && process.env.OCX_NATIVE !== "1") {
  const command = process.argv[2]
  const replacement = command === "upgrade" ? "`ocx update --check`" : "the OCX installer/uninstaller"
  console.error(`\`ocx ${command}\` manages the embedded engine install, not OCX. Use ${replacement} or \`ocx native ${command}\` explicitly.`)
  process.exit(2)
}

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

// OCX entrypoint. Set isolation before loading modules that read global roots.
process.env.OCX_ISOLATED = "1"
process.env.OPENCODE_CLIENT ??= "ocx"

await import("./index")

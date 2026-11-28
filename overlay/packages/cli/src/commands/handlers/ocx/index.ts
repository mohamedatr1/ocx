import fs from "node:fs"
import path from "node:path"
import { loadConfig } from "@opencode/ocx/config"
import { buildIndex } from "@opencode/ocx/index/builder"
import { rebuildIndex, recoverIndexRebuild } from "@opencode/ocx/index/activation"
import { dependencies, explain, impact, indexStatus, resolveProject, searchFiles, searchSymbols } from "@opencode/ocx/index/query"
import { clearProject, listProjects, openIndex } from "@opencode/ocx/index/store"
import { resolvePaths } from "@opencode/ocx/paths"
import { appendAudit } from "@opencode/ocx/security/audit-log"
import { OcxError } from "@opencode/ocx/util/errors"
import { safeRemove } from "@opencode/ocx/util/fs"
import { changedFiles, isGitRepo, topLevel } from "@opencode/ocx/util/git"
import { treeSignature } from "@opencode/ocx/index/watch"
import { color, confirm, field, heading, line, printJson } from "@opencode/ocx/util/output"
import { Ocx } from "../../ocx"
import { ocxHandler } from "./_run"

async function root() {
  return (await topLevel(process.cwd())) ?? process.cwd()
}

function requireIndex() {
  const paths = resolvePaths()
  recoverIndexRebuild(paths)
  if (!fs.existsSync(paths.indexDb)) {
    throw new OcxError("index-missing", 'no index database found; run "ocx index build"', 3)
  }
  return { paths, opened: openIndex(paths) }
}

export const build = ocxHandler(Ocx.index.commands.build, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const stats = await rebuildIndex({
    paths,
    root: await root(),
    config,
    privateRoots: [paths.config, paths.data, paths.state, paths.cache, paths.tmp],
  })
  appendAudit(paths, { event: "index.build", root: stats.root, files: stats.files, indexed: stats.indexed })
  if (input.json) return printJson(stats)
  heading("Index built")
  field("Project", stats.root)
  field("Files", String(stats.files))
  field("Indexed", String(stats.indexed))
  field("Skipped", String(stats.skipped))
  field("Symbols", String(stats.symbols))
  field("Duration", `${stats.durationMs}ms`)
})

export const update = ocxHandler(Ocx.index.commands.update, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const opened = openIndex(paths)
  try {
    const updateRoot = await root()
    const changed = (await isGitRepo(updateRoot)) ? await changedFiles(updateRoot) : undefined
    const stats = await buildIndex({
      root: updateRoot,
      db: opened.db,
      config,
      full: false,
      refresh: changed,
      privateRoots: [paths.config, paths.data, paths.state, paths.cache, paths.tmp],
    })
    appendAudit(paths, { event: "index.update", root: stats.root, indexed: stats.indexed, removed: stats.removed })
    if (input.json) return printJson(stats)
    heading("Index updated")
    field("Project", stats.root)
    field("Indexed changes", String(stats.indexed))
    field("Removed", String(stats.removed))
    field("Renamed", String(stats.renamed))
    field("Duration", `${stats.durationMs}ms`)
  } finally {
    opened.db.close()
  }
})

export const status = ocxHandler(Ocx.index.commands.status, async (input) => {
  const { opened } = requireIndex()
  try {
    const currentRoot = await root()
    const projects = listProjects(opened.db)
    const project = projects.find((item) => path.resolve(item.root) === path.resolve(currentRoot)) ?? projects[0]
    if (!project) {
      if (input.json) return printJson({ projects: [], indexed: false })
      return line('No project has been indexed yet. Run "ocx index build".')
    }
    const report = indexStatus(opened.db, project.id)
    if (input.json) return printJson({ projects, current: report })
    heading("Index status")
    field("Project", report.project.root)
    field("Files", String(report.files))
    field("Symbols", String(report.symbols))
    field("Imports", String(report.imports))
    field("References", String(report.refs))
    field("Built", report.builtAt ? new Date(report.builtAt).toISOString() : "never")
    field("Duration", report.durationMs === null ? "n/a" : `${report.durationMs}ms`)
    for (const language of report.languages) line(`  ${language.language}: ${language.files} file(s)`)
    if (report.dna.entryPoints.length > 0) line(`Entry points: ${report.dna.entryPoints.slice(0, 5).join(", ")}`)
    if (report.dna.testFiles.length > 0) line(`Tests: ${report.dna.testFiles.length} file(s)`)
  } finally {
    opened.db.close()
  }
})

export const search = ocxHandler(Ocx.index.commands.search, async (input) => {
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    const hits = searchFiles(opened.db, project.id, input.query.join(" "), input.limit)
    if (input.json) return printJson({ project: project.root, query: input.query.join(" "), hits })
    heading(`Search: ${input.query.join(" ")}`)
    if (hits.length === 0) return line("No indexed files matched.")
    for (const hit of hits) line(`${color.cyan(hit.path)}  ${hit.snippet.replace(/\s+/g, " ").slice(0, 180)}`)
  } finally {
    opened.db.close()
  }
})

export const symbol = ocxHandler(Ocx.index.commands.symbol, async (input) => {
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    const hits = searchSymbols(opened.db, project.id, input.name, input.limit)
    if (input.json) return printJson({ project: project.root, name: input.name, hits })
    heading(`Symbol: ${input.name}`)
    if (hits.length === 0) return line("No indexed symbol matched.")
    for (const hit of hits) line(`${hit.kind.padEnd(10)} ${hit.path}:${hit.line}  ${hit.name}${hit.exported ? " (exported)" : ""}`)
  } finally {
    opened.db.close()
  }
})

export const dependencyHandler = ocxHandler(Ocx.index.commands.dependencies, async (input) => {
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    const report = dependencies(opened.db, project.id, relative(project.root, input.path))
    if (input.json) return printJson(report)
    heading(`Dependencies: ${report.file}`)
    line("Imports:")
    for (const item of report.imports) line(`  ${item.resolved ?? "(unresolved)"} <- ${item.specifier} (${item.kind})`)
    line("Imported by:")
    for (const file of report.importedBy) line(`  ${file}`)
  } finally {
    opened.db.close()
  }
})

export const impactHandler = ocxHandler(Ocx.index.commands.impact, async (input) => {
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    const report = impact(opened.db, project.id, relative(project.root, input.path))
    if (input.json) return printJson(report)
    heading(`Impact: ${report.file}`)
    field("Direct importers (confirmed)", String(report.directImporters.length))
    for (const file of report.directImporters) line(`  ${file}`)
    field("Referenced symbols (inferred)", String(report.referencedSymbols.length))
    for (const symbol of report.referencedSymbols) line(`  ${symbol.name}: ${symbol.hits} hit(s) in ${symbol.files.length} file(s)`)
    field("Related tests (inferred)", String(report.relatedTests.length))
    for (const file of report.relatedTests) line(`  ${file}`)
    field("Config files", String(report.configFiles.length))
    for (const file of report.configFiles) line(`  ${file}`)
    line("Limitations:")
    for (const limitation of report.limitations) line(`  - ${limitation}`)
  } finally {
    opened.db.close()
  }
})

export const explainHandler = ocxHandler(Ocx.index.commands.explain, async (input) => {
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    const report = explain(opened.db, project.id, relative(project.root, input.path))
    if (input.json) return printJson(report)
    heading(`Explain: ${report.file}`)
    field("Language", report.language)
    field("Size", `${report.size} bytes`)
    line("Symbols:")
    for (const symbol of report.symbols) line(`  ${symbol.kind.padEnd(10)} ${symbol.name} (line ${symbol.line})`)
    line("Imports:")
    for (const item of report.imports) line(`  ${item.resolved ?? item.specifier}`)
    line("Imported by:")
    for (const file of report.importedBy) line(`  ${file}`)
  } finally {
    opened.db.close()
  }
})

export const clean = ocxHandler(Ocx.index.commands.clean, async (input) => {
  const paths = resolvePaths()
  if (!input.yes) {
    if (!(await confirm(input.all ? "Delete the entire OCX index database?" : "Delete this project's index?", false))) return
  }
  if (input.all) {
    if (!fs.existsSync(paths.indexDb)) throw new OcxError("index-missing", "index database does not exist", 3)
    for (const suffix of ["", "-wal", "-shm", ".rebuild", ".rebuild-wal", ".rebuild-shm", ".rebuild-journal", ".previous", ".previous-wal", ".previous-shm", ".previous-journal"]) {
      const file = paths.indexDb + suffix
      if (fs.existsSync(file)) safeRemove(file, [paths.data])
    }
    appendAudit(paths, { event: "index.clean", all: true })
    if (input.json) return printJson({ removed: paths.indexDb })
    return line(`Removed ${paths.indexDb}`)
  }
  const { opened } = requireIndex()
  try {
    const project = resolveProject(opened.db, await root())
    clearProject(opened.db, project.id)
    appendAudit(paths, { event: "index.clean", root: project.root })
    if (input.json) return printJson({ removed: project.root })
    line(`Removed the index for ${project.root}`)
  } finally {
    opened.db.close()
  }
})

export const watch = ocxHandler(Ocx.index.commands.watch, async (input) => {
  const paths = resolvePaths()
  const config = (await loadConfig(paths)).config
  const opened = openIndex(paths)
  let running = true
  const controller = new AbortController()
  const stop = () => {
    running = false
    controller.abort()
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  try {
    const watchRoot = await root()
    let signature = ""
    let first = true
    while (running) {
      const git = await isGitRepo(watchRoot)
      const changed = git ? (await changedFiles(watchRoot)).sort() : []
      const current = git ? changed.join("\0") : await treeSignature(watchRoot, config.index.exclude)
      if (first || current !== signature) {
        const stats = await buildIndex({
          root: watchRoot,
          db: opened.db,
          config,
          full: false,
          ...(git && !first ? { refresh: changed } : {}),
          privateRoots: [paths.config, paths.data, paths.state, paths.cache, paths.tmp],
          signal: controller.signal,
        })
        if (input.json) printJson(stats)
        else if (stats.indexed > 0 || stats.removed > 0) line(`${new Date().toISOString()} indexed ${stats.indexed}, removed ${stats.removed}`)
        signature = current
        first = false
      }
      await Bun.sleep(Math.max(250, input.interval))
    }
  } finally {
    process.off("SIGINT", stop)
    process.off("SIGTERM", stop)
    opened.db.close()
  }
})

function relative(root: string, file: string) {
  return path.isAbsolute(file) ? path.relative(root, file).replaceAll("\\", "/") : file.replaceAll("\\", "/")
}

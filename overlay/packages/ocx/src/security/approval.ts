const DESTRUCTIVE = [
  /^(?:rm|rmdir|del|erase|format|mkfs(?:\.\w+)?|dd|shutdown|reboot)$/i,
  /^remove-item$/i,
]

const DESTRUCTIVE_GIT = [
  /^reset$/i,
  /^clean$/i,
]

/** Classify a command that is destructive enough to require explicit host approval. */
export function destructiveAction(command: string, args: readonly string[] = []): string | undefined {
  const base = command.split(/[\\/]/).at(-1)?.replace(/\.exe$/i, "") ?? command
  if (DESTRUCTIVE.some((pattern) => pattern.test(base))) return `${base} ${args.join(" ")}`.trim()
  if (base.toLowerCase() === "git" && DESTRUCTIVE_GIT.some((pattern) => pattern.test(args[0] ?? ""))) {
    if (args.includes("--hard") || args.includes("-f") || args.includes("--force") || args.includes("-fd") || args.includes("-x")) {
      return `git ${args.join(" ")}`
    }
  }
  if (base.toLowerCase() === "git" && args[0]?.toLowerCase() === "push" && args.some((arg) => arg === "--force" || arg === "-f")) {
    return `git ${args.join(" ")}`
  }
  return undefined
}

export function requireDestructiveApproval(action: string, approved: boolean): void {
  if (!approved) throw new Error(`explicit destructive-action approval required: ${action}`)
}

export type Options = { enabled: boolean; completeAtLineEnd: boolean; completeShell: boolean; minSuggestedWordLength: number; acceptKeys: string[]; dismissKeys: string[]; cycleNextKeys: string[]; cyclePreviousKeys: string[] }

function keys(value: unknown, fallback: string[], name: string): string[] {
  if (value === undefined) return fallback
  if (!Array.isArray(value) || value.some((key) => typeof key !== "string" || !key.trim())) {
    throw new Error(`Prompt completion ${name} must be an array of non-empty keybindings`)
  }
  return [...new Set(value.map((key: string) => key.trim()))]
}

export function resolveOptions(input: Readonly<Record<string, unknown>>): Options {
  if (input.enabled !== undefined && typeof input.enabled !== "boolean") throw new Error("Prompt completion enabled must be a boolean")
  if (input.completeAtLineEnd !== undefined && typeof input.completeAtLineEnd !== "boolean") throw new Error("Prompt completion completeAtLineEnd must be a boolean")
  if (input.completeShell !== undefined && typeof input.completeShell !== "boolean") throw new Error("Prompt completion completeShell must be a boolean")
  if (input.minSuggestedWordLength !== undefined && (typeof input.minSuggestedWordLength !== "number" || !Number.isInteger(input.minSuggestedWordLength) || input.minSuggestedWordLength < 0)) throw new Error("Prompt completion minSuggestedWordLength must be a non-negative integer")
  const resolved = {
    enabled: input.enabled !== false,
    completeAtLineEnd: input.completeAtLineEnd === true,
    completeShell: input.completeShell !== false,
    minSuggestedWordLength: input.minSuggestedWordLength ?? 0,
    acceptKeys: keys(input.acceptKeys, ["tab", "right"], "acceptKeys"),
    dismissKeys: keys(input.dismissKeys, ["escape"], "dismissKeys"),
    cycleNextKeys: keys(input.cycleNextKeys, [], "cycleNextKeys"),
    cyclePreviousKeys: keys(input.cyclePreviousKeys, [], "cyclePreviousKeys"),
  }
  const owners = new Map<string, string>()
  for (const [name, bindings] of [
    ["acceptKeys", resolved.acceptKeys],
    ["dismissKeys", resolved.dismissKeys],
    ["cycleNextKeys", resolved.cycleNextKeys],
    ["cyclePreviousKeys", resolved.cyclePreviousKeys],
  ] as const) {
    for (const key of bindings) {
      const owner = owners.get(key)
      if (owner) throw new Error(`Prompt completion keybinding "${key}" is used by both ${owner} and ${name}`)
      owners.set(key, name)
    }
  }
  return resolved
}

export type CompletionCommand =
  | { type: "toggle" }
  | { type: "enable"; value: boolean }
  | { type: "clear" }
  | { type: "shell"; value: boolean }
  | { type: "casing" }
  | { type: "status" }
  | { type: "invalid" }

export function parseCompletionCommand(input: string | undefined): CompletionCommand {
  const raw = input?.trim().toLowerCase() ?? ""
  if (!raw || raw === "toggle") return { type: "toggle" }
  if (raw === "clear" || raw === "reset") return { type: "clear" }
  if (raw === "clear casing" || raw === "reset casing") return { type: "casing" }
  if (raw === "status" || raw === "info") return { type: "status" }
  if (raw === "on") return { type: "enable", value: true }
  if (raw === "off") return { type: "enable", value: false }
  if (raw === "shell on") return { type: "shell", value: true }
  if (raw === "shell off") return { type: "shell", value: false }
  return { type: "invalid" }
}

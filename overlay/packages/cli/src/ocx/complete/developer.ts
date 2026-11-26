// Curated software-prompt prior. The spoken-English frequencies in words.ts
// under-represent words like "implement", "refactor" and "component", so these
// terms get explicit weights. Counts only establish relative rank; they are not
// corpus measurements.
const GROUPS: readonly (readonly [number, string])[] = [
  [30_000, "implement refactor complete function feature project prompt session update create config test error code"],
  [20_000, "implementation completion refactoring repository dependency dependencies configuration verify review commit command context model agent plugin server client database query schema migration endpoint middleware workspace token memory security performance"],
  [12_000, "tests testing bug bugfix lint typecheck build compile deploy release version package module class interface method variable parameter argument return async await promise callback event handler request response route api cli tui ui json yaml markdown file directory path source codebase architecture pattern design plan behavior change issue problem solution default option settings environment secret auth permission policy profile index search symbol reference impact benchmark latency cache log debug trace coverage assertion mock fixture snapshot diff patch hunk branch merge conflict rebase stash pull push tag changelog readme license"],
  [8_000, "typescript javascript python rust golang java ruby php node bun deno react solid vue svelte nextjs vite tailwind postgres postgresql mysql sqlite redis docker dockerfile kubernetes terraform github gitlab tsconfig gitignore"],
]

export const developerFrequencies = GROUPS.flatMap(([count, words]) =>
  words.split(" ").map((word) => ({ word, count })),
)

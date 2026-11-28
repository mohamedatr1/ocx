import { runNextTui } from "../../../ocx/next-tui"
import { Ocx } from "../../ocx"
import { ocxHandler } from "./_run"

export const handler = ocxHandler(Ocx.tui, async (input) => {
  if (!input.next) {
    throw new Error("The redesigned workspace is available with `ocx tui --next`; the default TUI remains `ocx`.")
  }
  await runNextTui({ directory: process.cwd() })
})

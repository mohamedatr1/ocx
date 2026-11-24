import { Effect, Option } from "effect"
import { fail } from "@opencode/ocx/util/output"
import { Runtime } from "../../../framework/runtime"
import type { Spec } from "../../../framework/spec"

export function ocxHandler<const Node extends Spec.Any>(
  node: Node,
  run: (input: Runtime.Input<Node>) => Promise<void> | void,
) {
  return Runtime.handler(node, (input: Runtime.Input<Node>) =>
    Effect.promise(async () => {
      try {
        await run(input)
      } catch (cause) {
        fail(cause)
      }
    }),
  )
}

export function optional<T>(value: Option.Option<T>) {
  return Option.getOrUndefined(value)
}

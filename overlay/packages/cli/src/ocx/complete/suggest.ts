export type PromptMessage = {
  readonly type: string
  readonly text?: string
  readonly content?: readonly {
    readonly type: string
    readonly text?: string
    readonly name?: string
    readonly state?: {
      readonly status?: string
      readonly input?: unknown
      readonly error?: unknown
    }
  }[]
}

function commandOf(tool: NonNullable<PromptMessage["content"]>[number]): string {
  const input = tool.state?.input
  if (!input || typeof input !== "object") return ""
  const command = "command" in input ? input.command : undefined
  return typeof command === "string" ? command.toLowerCase() : ""
}

function actionFromOffer(text: string): string | undefined {
  const offer = /(?:^[ \t]*(?:[-*][ \t]+)?|[.!?]\s+|\n\s*(?:[-*]\s+)?)(?:would you like me to|should i|shall i|do you want me to|may i|can i)\s+([^?.\n]{3,120})/i.exec(text)
  if (!offer) return
  let action = offer[1]!.trim().replace(/^(?:also|now|go ahead and|please)\s+/i, "")
  if (!action) return
  if (/^(?:proceed|continue|go ahead|do that|do so)\b/i.test(action)) return "Continue"
  if (/^help\b.*\banything else\b/i.test(action)) return "No, that's all for now"
  // Never turn an offer into an automatic-looking destructive command.
  if (/\b(?:delete|remove|drop|truncate|reset|force|overwrite|discard|erase|rm|wipe|purge|kill|clean|migrate|alter|shutdown|terminate)\b/i.test(action)) return "Review the proposed change"
  if (action.length > 80) action = action.slice(0, 79).replace(/\s+\S*$/, "")
  return action[0]!.toUpperCase() + action.slice(1)
}

function genericSuggestion(user: string): string {
  if (/fix|bug|error|issue|regression/.test(user)) return "Verify the fix"
  if (/test|spec|verify|check|lint|typecheck/.test(user)) return "Run the tests"
  if (/implement|add|create|build|feature|refactor/.test(user)) return "Run the tests"
  if (/review|audit|inspect/.test(user)) return "Apply the review findings"
  if (/commit|push|release|merge/.test(user)) return "Show me the diff"
  return "Continue"
}

/** Picks a short, actionable prompt to offer in an empty composer after a turn. */
export function nextPromptSuggestion(messages: readonly PromptMessage[]): string | undefined {
  const assistant = messages.findLast((message) => message.type === "assistant")
  const user = messages.findLast((message) => message.type === "user")
  const userText = (user?.text ?? "").toLowerCase()
  if (!assistant) return genericSuggestion(userText)

  const content = assistant.content ?? []
  const text = content
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("\n")
    .trim()
  const assistantText = text.toLowerCase()
  const tools = content.filter((part) => part.type === "tool")
  const failed = tools.findLast((tool) => tool.state?.status === "error")
  if (failed) {
    const command = commandOf(failed)
    if (/test|spec|vitest|jest|pytest/.test(command)) return "Fix the failing tests"
    if (/lint|typecheck|check|build/.test(command)) return "Fix the failing checks"
    return "Investigate the error"
  }
  if (/tests? (?:are )?failing|failing tests?|test failures?|tests? failed/.test(assistantText)) return "Fix the failing tests"
  if (/lint|typecheck|type check|build failed|build error|compilation error/.test(assistantText)) return "Fix the build"
  const offer = actionFromOffer(text)
  if (offer) return offer
  if (/tests? (?:passed|pass|succeed|are green)|all tests pass|verification passed/.test(assistantText)) return "Commit the changes"
  if (/modified|changed|updated|edited|created .*file|deleted .*file|diff|patch/.test(assistantText)) return "Review the changes"
  if (tools.some((tool) => /edit|write|patch|apply|multiedit/.test(tool.name ?? ""))) return "Review the changes"
  if (/next step|remaining|follow-up|follow up|what's next/.test(assistantText)) return "Continue with the next step"
  if (/error|exception|traceback|failed|failure/.test(assistantText)) return "Investigate the error"

  const question = /([^?\n]{0,120})\?\s*$/.exec(text)?.[1]?.trim().toLowerCase()
  if (question) {
    if (/what (?:should|would) .* do next|what'?s next|anything else|how would you like/.test(question)) return "Continue"
    if (/which|what (?:file|approach|option|way)/.test(question)) return "Use the recommended approach"
    if (/what do you think|how (?:does|did) (?:this|it) look/.test(question)) return "Looks good"
    if (/is (?:this|that) (?:correct|right)/.test(question)) return "Yes, that's correct"
    if (/does (?:this|that|it) work/.test(question)) return "Yes, it works"
    if (/\b(?:does|did|is|are|was|were|can|could|will|would|should)\b/.test(question)) return "Yes, looks good"
    return "Yes, please proceed"
  }
  if (/explain|why|how does|how do|what is/.test(userText)) return "Give me an example"
  if (/review|audit/.test(userText)) return "Apply the review findings"
  return genericSuggestion(userText)
}

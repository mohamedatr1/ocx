import { applyEdits, modify, parse, printParseErrorCode, type ParseError } from "jsonc-parser"
import { OcxError } from "./errors.js"

export function parseJsonc<T = unknown>(text: string, filename: string): T {
  const errors: ParseError[] = []
  const value = parse(text, errors, { allowTrailingComma: true, disallowComments: false })
  if (errors.length > 0) {
    const first = errors[0]
    throw new OcxError(
      "json-parse",
      `${filename}: ${printParseErrorCode(first.error)} at offset ${first.offset}`,
    )
  }
  return value as T
}

export function editJsonc(text: string, keyPath: (string | number)[], value: unknown) {
  const edits = modify(text, keyPath, value, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: text.includes("\r\n") ? "\r\n" : "\n" },
  })
  return applyEdits(text, edits)
}

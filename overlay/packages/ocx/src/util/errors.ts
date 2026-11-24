export const EXIT = {
  ok: 0,
  failure: 1,
  usage: 2,
  unavailable: 3,
  interrupted: 130,
} as const

export class OcxError extends Error {
  readonly code: string
  readonly exitCode: number
  readonly details?: unknown

  constructor(code: string, message: string, exitCode: number = EXIT.usage, details?: unknown) {
    super(message)
    this.name = "OcxError"
    this.code = code
    this.exitCode = exitCode
    this.details = details
  }
}

export function errorMessage(cause: unknown) {
  if (cause instanceof Error) return cause.message
  return String(cause)
}

export function asOcxError(cause: unknown, code = "unexpected", exitCode: number = EXIT.failure) {
  if (cause instanceof OcxError) return cause
  return new OcxError(code, errorMessage(cause), exitCode)
}

import { expect, test } from "bun:test"
import { destructiveAction, requireDestructiveApproval } from "./approval.js"

test("classifies destructive commands without flagging ordinary checks", () => {
  expect(destructiveAction("rm", ["-rf", "build"])).toBe("rm -rf build")
  expect(destructiveAction("C:\\Windows\\System32\\format.exe", ["C:"])).toBe("format C:")
  expect(destructiveAction("git", ["reset", "--hard"])).toBe("git reset --hard")
  expect(destructiveAction("git", ["push", "--force"])).toBe("git push --force")
  expect(destructiveAction("git", ["status"])).toBeUndefined()
  expect(destructiveAction("bun", ["test"])).toBeUndefined()
})

test("requires an explicit approval", () => {
  expect(() => requireDestructiveApproval("rm -rf build", false)).toThrow(/approval/)
  expect(() => requireDestructiveApproval("rm -rf build", true)).not.toThrow()
})

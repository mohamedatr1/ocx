import { expect, test } from "bun:test"
import { recorderArgs } from "./capture.js"

test("dispatches ffmpeg by platform instead of treating Linux as macOS", () => {
  const linux = recorderArgs({ kind: "ffmpeg", platform: "linux", output: "out.wav", seconds: 3 })
  expect(linux).toContain("pulse")
  expect(linux.join(" ")).not.toContain("avfoundation")
  expect(linux).toContain("-t")
  const alsa = recorderArgs({ kind: "ffmpeg", platform: "linux", device: "hw:1,0", output: "out.wav" })
  expect(alsa).toContain("alsa")
  expect(alsa).toContain("hw:1,0")
  const mac = recorderArgs({ kind: "ffmpeg", platform: "darwin", device: "2", output: "out.wav" })
  expect(mac).toContain("avfoundation")
  expect(mac).toContain(":2")
  const windows = recorderArgs({ kind: "ffmpeg", platform: "win32", device: "Mic", output: "out.wav" })
  expect(windows).toContain("dshow")
  expect(windows).toContain("audio=Mic")
})

test("dispatches arecord and parecord without ffmpeg flags", () => {
  const arecord = recorderArgs({ kind: "arecord", device: "hw:0,0", seconds: 5, output: "out.wav" })
  expect(arecord).toEqual(["-D", "hw:0,0", "-f", "S16_LE", "-r", "16000", "-c", "1", "-d", "5", "out.wav"])
  const parecord = recorderArgs({ kind: "parecord", device: "alsa_input.usb-mic", output: "out.wav" })
  expect(parecord).toContain("--file-format=wav")
  expect(parecord).toContain("--device")
  expect(parecord).toContain("alsa_input.usb-mic")
})

import fs from "node:fs"

// Reads the most recent PCM16 mono window from a growing WAV file.
// Returns 0..1 on a -60 dBFS..0 dBFS scale. Missing or unreadable files are silence.
export function readAudioLevel(file: string, windowBytes = 3_200) {
  let fd: number | undefined
  try {
    fd = fs.openSync(file, "r")
    const size = fs.fstatSync(fd).size
    const bytes = Math.min(windowBytes, Math.max(0, size - 44))
    if (bytes < 2) return 0
    const buffer = Buffer.alloc(bytes)
    fs.readSync(fd, buffer, 0, bytes, size - bytes)
    let sum = 0
    let samples = 0
    for (let index = 0; index + 1 < buffer.length; index += 2) {
      const sample = buffer.readInt16LE(index) / 32768
      sum += sample * sample
      samples++
    }
    if (samples === 0) return 0
    const rms = Math.sqrt(sum / samples)
    const db = 20 * Math.log10(Math.max(rms, 1e-7))
    return Math.max(0, Math.min(1, (db + 60) / 60))
  } catch {
    return 0
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd)
      } catch {}
    }
  }
}

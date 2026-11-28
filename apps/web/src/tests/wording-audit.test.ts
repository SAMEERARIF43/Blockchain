/* Wording audit test.
   Scans the web source for forbidden profit-guarantee / real-time phrases
   and asserts none appear. Runs on every `npm test`.
*/

import { describe, it, expect } from "vitest"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const ROOT = join(__dirname, "..")

const FORBIDDEN = [
  "guaranteed",
  "risk-free",
  "will profit",
  "sure win",
  "buy now",
  "you should trade",
  /\blive\b/i,      // standalone "live" (real-time claim)
  /real[- ]time/i,  // "real-time" / "real time"
]

function collectFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectFiles(full))
    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ")
}

describe("wording audit", () => {
  it("contains no forbidden profit-guarantee or real-time phrases", () => {
    const files = collectFiles(ROOT).filter(
      (f) => !f.endsWith("wording-audit.test.ts"),
    )
    const violations: Array<{ file: string; phrase: string }> = []

    for (const file of files) {
      const content = normalize(readFileSync(file, "utf-8"))
      for (const phrase of FORBIDDEN) {
        const pattern =
          typeof phrase === "string" ? new RegExp(phrase, "i") : phrase
        const match = content.match(pattern)
        if (match) {
          violations.push({ file, phrase: match[0] })
        }
      }
    }

    expect(violations).toEqual([])
  })

  it("describes data as delayed (not live / real-time) in UI copy", () => {
    const files = collectFiles(join(ROOT, "components"))
    let foundDelayed = false
    for (const file of files) {
      const content = readFileSync(file, "utf-8").toLowerCase()
      if (content.includes("delayed daily data") || content.includes("delayed data")) {
        foundDelayed = true
        break
      }
    }
    expect(foundDelayed).toBe(true)
  })
})

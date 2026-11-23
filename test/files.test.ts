import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { expect, test } from "vitest"
import { checkFiles, json, writeFiles, type FileMap } from "../generator/files.ts"
import { generateAll } from "../generator/generate.ts"
import { buildModel } from "../generator/model.ts"
import { fixtureInput } from "./helpers/fixture.ts"

function root(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "determyn-files-"))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  return dir
}

const wanted: FileMap = new Map<string, string | Uint8Array>([
  ["plugins/claude/determyn/a.md", "same\n"],
  ["plugins/claude/determyn/b.md", "new text\n"],
  ["skills/determyn/SKILL.md", "missing\n"],
  ["plugins/claude/determyn/icon.png", new Uint8Array([1, 2, 3])],
])

test("json is two-space JSON with a final newline", () => {
  expect(json({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}\n')
})

test("checkFiles reports missing, changed and extra", () => {
  const dir = root({
    "plugins/claude/determyn/a.md": "same\n",
    "plugins/claude/determyn/b.md": "old text\n",
    "plugins/claude/determyn/stale.md": "stale\n",
    "plugins/claude/determyn/icon.png": "\u0001\u0002\u0003",
    "src/kept.md": "not owned\n",
  })
  expect(checkFiles(dir, wanted)).toEqual([
    { path: "plugins/claude/determyn/b.md", kind: "changed" },
    { path: "skills/determyn/SKILL.md", kind: "missing" },
    { path: "plugins/claude/determyn/stale.md", kind: "extra" },
  ])
})

test("writeFiles deletes stale files under owned dirs and leaves others alone", () => {
  const dir = root({
    "plugins/claude/determyn/a.md": "same\n",
    "plugins/claude/determyn/stale.md": "stale\n",
    "commands/determyn/old.toml": "x\n",
    "src/kept.md": "not owned\n",
  })
  expect(writeFiles(dir, wanted)).toEqual({ written: 3, deleted: 2 })
  expect(existsSync(join(dir, "plugins/claude/determyn/stale.md"))).toBe(false)
  expect(existsSync(join(dir, "commands/determyn/old.toml"))).toBe(false)
  expect(readFileSync(join(dir, "src/kept.md"), "utf8")).toBe("not owned\n")
  expect([...readFileSync(join(dir, "plugins/claude/determyn/icon.png"))]).toEqual([1, 2, 3])
  expect(checkFiles(dir, wanted)).toEqual([])
})

test("text output is LF without a BOM", () => {
  for (const [, content] of generateAll(buildModel(fixtureInput())))
    if (typeof content === "string") {
      expect(content).not.toContain("\r")
      expect(content.charCodeAt(0)).not.toBe(0xfeff)
    }
})

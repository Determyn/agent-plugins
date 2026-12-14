import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { checkSchemas } from "../../generator/checks/schemas.ts"
import type { FileMap } from "../../generator/files.ts"
import { generatedFiles } from "../helpers/fixture.ts"

const files = generatedFiles()

function mutated(path: string, fn: (j: any) => void): FileMap {
  const copy: FileMap = new Map(files)
  const json = JSON.parse(copy.get(path) as string)
  fn(json)
  copy.set(path, JSON.stringify(json))
  return copy
}

test("the generated files pass", () => {
  expect(checkSchemas(files)).toEqual([])
})

test.each<[string, string, (j: any) => void]>([
  ["author.url on the Cursor manifest", "plugins/cursor/determyn/.cursor-plugin/plugin.json", (j) => (j.author.url = "https://determyn.com")],
  ["$schema on the Cursor manifest", "plugins/cursor/determyn/.cursor-plugin/plugin.json", (j) => (j.$schema = "https://example.com/s.json")],
  ["an oauth key on the Codex server", "plugins/codex/determyn/mcp.json", (j) => (j.mcpServers.determyn.oauth = { clientId: "x" })],
  ["a displayName on the Agent Plugins manifest", "plugins/copilot/determyn/plugin.json", (j) => (j.displayName = "Determyn")],
  ["a 101-character registry description", "server.json", (j) => (j.description = "x".repeat(101))],
  ["a Copilot manifest without keywords", "plugins/copilot/determyn/plugin.json", (j) => delete j.keywords],
  ["a fourth suggested prompt", "plugins/antigravity/determyn/.antigravity-plugin/plugin.json", (j) => j.suggestedPrompts.push("a")],
])("fails on %s, naming the file", (_, path, fn) => {
  const issues = checkSchemas(mutated(path, fn))
  expect(issues.length).toBeGreaterThan(0)
  expect(issues.every((i) => i.path === path)).toBe(true)
})

test("every vendored schema's sha256 matches SOURCES.json", () => {
  const sources = JSON.parse(readFileSync("generator/schemas/vendor/SOURCES.json", "utf8"))
  const names = Object.keys(sources.files)
  expect(names).toHaveLength(6)
  for (const name of names) {
    const hash = createHash("sha256").update(readFileSync(`generator/schemas/vendor/${name}`)).digest("hex")
    expect(hash, name).toBe(sources.files[name].sha256)
  }
})

import { expect, test } from "vitest"
import { checkGeminiAgent } from "../../generator/checks/gemini-agent.ts"
import type { FileMap } from "../../generator/files.ts"
import { generateAll } from "../../generator/generate.ts"
import { buildModel } from "../../generator/model.ts"
import { fixtureConfig as c, fixtureInput, readJson, readText } from "../helpers/fixture.ts"

const model = buildModel(fixtureInput())
const files = generateAll(model)
const read = (p: string) => readJson(files, p)
const P = "plugins/gemini-agent/determyn"
const MANIFEST = `${P}/.gemini-plugin/plugin.json`

test("gemini-agent plugin.json lists every prefixed skill", () => {
  const manifest = read(MANIFEST)
  expect(manifest.skills).toEqual([
    "./skills/determyn-note-taker/SKILL.md",
    "./skills/determyn-onboarding/SKILL.md",
    "./skills/determyn/SKILL.md",
  ])
  expect(manifest).toMatchObject({ name: "determyn", displayName: "Determyn", version: c.version, description: c.description })
})

test("mcp_config.json, prefixed skills with spec keys only, and the release files", () => {
  expect(read(`${P}/mcp_config.json`)).toEqual({ mcpServers: { determyn: { serverUrl: "https://mcp.determyn.com/mcp" } } })
  expect(readText(files, `${P}/skills/determyn-onboarding/SKILL.md`)).not.toContain("disable-model-invocation")
  expect(readText(files, `${P}/CHANGELOG.md`)).toContain(`## ${c.version}`)
  expect(files.has(`${P}/LICENSE`)).toBe(true)
  expect(files.get(`${P}/assets/logo.png`)).toBeInstanceOf(Uint8Array)
})

test("displayName carries no host prefix or Plugin/MCP suffix", () => {
  for (const path of [MANIFEST, "plugins/antigravity/determyn/.antigravity-plugin/plugin.json"]) {
    const name = read(path).displayName as string
    expect(name).not.toMatch(/(plugin|mcp)$/i)
    expect(name).not.toMatch(/^(gemini|antigravity|google)\b/i)
  }
})

function mutate(fn: (f: FileMap, m: any) => void): FileMap {
  const copy: FileMap = new Map(files)
  const manifest = JSON.parse(copy.get(MANIFEST) as string)
  fn(copy, manifest)
  copy.set(MANIFEST, JSON.stringify(manifest))
  return copy
}

test("checkGeminiAgent passes the generated package", () => {
  expect(checkGeminiAgent(model, files)).toEqual([])
})

test.each<[string, (f: FileMap, m: any) => void, RegExp]>([
  ["a required field", (_, m) => delete m.author, /author/],
  ["the plugin name prefix", (_, m) => (m.name = "crm"), /name.*determyn/],
  ["a skill name prefix", (f, m) => {
    m.skills.push("./skills/notes/SKILL.md")
    f.set(`${P}/skills/notes/SKILL.md`, "x")
  }, /notes.*determyn/],
  ["a Google product name", (f, m) => {
    m.skills.push("./skills/determyn-bigquery/SKILL.md")
    f.set(`${P}/skills/determyn-bigquery/SKILL.md`, "x")
  }, /bigquery/],
  ["the version format", (_, m) => (m.version = "1.0"), /MAJOR\.MINOR\.PATCH/],
  ["a changelog section", (f) => f.set(`${P}/CHANGELOG.md`, "# Changelog\n"), /CHANGELOG\.md.*## /],
  ["README.md", (f) => f.delete(`${P}/README.md`), /README\.md/],
  ["LICENSE", (f) => f.delete(`${P}/LICENSE`), /LICENSE/],
  ["the MCP host", (f) => f.set(`${P}/mcp_config.json`, JSON.stringify({ mcpServers: { determyn: { serverUrl: "https://mcp.example.com/mcp" } } })), /determyn\.com/],
  ["the skills list", (_, m) => m.skills.pop(), /skills list/],
])("catches %s", (_, fn, message) => {
  const issues = checkGeminiAgent(model, mutate(fn))
  expect(issues.map((i) => i.message).join("\n")).toMatch(message)
  for (const issue of issues) expect(issue.rule).toBe("gemini-agent")
})

import { expect, test } from "vitest"
import { fixtureConfig as c, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const read = (p: string) => readJson(files, p)
const P = "plugins/antigravity/determyn"

test("antigravity plugin.json", () => {
  expect(read(`${P}/.antigravity-plugin/plugin.json`)).toEqual({
    $schema: "https://antigravity.google/schemas/v1/plugin.json",
    name: "determyn",
    displayName: "Determyn",
    description: c.antigravityDescription,
    version: c.version,
    logo: "assets/logo.png",
    suggestedPrompts: c.suggestedPrompts,
    author: { name: "Determyn", email: c.author.email, url: "https://determyn.com" },
    homepage: "https://determyn.com",
    repository: "https://github.com/Determyn/agent-plugins",
    license: "Apache-2.0",
    keywords: c.keywords,
  })
})

test("mcp_config.json uses serverUrl, and no other MCP file ships", () => {
  expect(read(`${P}/mcp_config.json`)).toEqual({ mcpServers: { determyn: { serverUrl: "https://mcp.determyn.com/mcp" } } })
  expect(files.has(`${P}/mcp.json`)).toBe(false)
  expect(files.has(`${P}/.mcp.json`)).toBe(false)
})

test("bare skills; explicit-only ones turn off model invocation", () => {
  expect(readText(files, `${P}/skills/onboarding/SKILL.md`)).toContain("\ndisable-model-invocation: true\n")
  expect(readText(files, `${P}/skills/note-taker/SKILL.md`)).not.toContain("disable-model-invocation")
  expect(files.get(`${P}/assets/logo.png`)).toBeInstanceOf(Uint8Array)
  expect(readText(files, `${P}/README.md`)).toContain("agy plugin install")
})

import { expect, test } from "vitest"
import { fixtureConfig as c, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const skill = (name: string) => c.skills.find((s) => s.name === name)!

test("gemini-extension.json", () => {
  expect(readJson(files, "gemini-extension.json")).toEqual({
    name: "determyn",
    version: c.version,
    description: c.description,
    contextFileName: "GEMINI.md",
    mcpServers: { determyn: { url: "https://mcp.determyn.com/mcp", type: "http" } },
  })
})

test("GEMINI.md stays under 300 words and names the prefixed skills and sign-in", () => {
  const text = readText(files, "GEMINI.md")
  expect(text.split(/\s+/).filter(Boolean).length).toBeLessThan(300)
  expect(text).toContain("`determyn-note-taker`")
  expect(text).toContain("/mcp auth determyn")
  expect(text).toContain("Writes wait for a yes")
})

test("commands are thin TOML", () => {
  expect(readText(files, "commands/determyn/note-taker.toml")).toBe(
    `description = ${JSON.stringify(skill("note-taker").shortDescription)}\nprompt = "Use the determyn-note-taker skill for this request. {{args}}"\n`,
  )
})

test("no command for skills with geminiCommand false", () => {
  expect(files.has("commands/determyn/determyn.toml")).toBe(false)
  expect(files.has("commands/determyn/onboarding.toml")).toBe(true)
})

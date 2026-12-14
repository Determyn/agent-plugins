import { expect, test } from "vitest"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"
import { fixtureConfig as c, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const read = (p: string) => readJson(files, p)
const P = "plugins/cursor/determyn"

test("plugin.json: no $schema, author without url", () => {
  expect(read(`${P}/.cursor-plugin/plugin.json`)).toEqual({
    name: "determyn",
    displayName: "Determyn",
    description: c.description,
    version: c.version,
    author: { name: "Determyn", email: c.author.email },
    homepage: "https://determyn.com",
    repository: "https://github.com/Determyn/agent-plugins",
    license: "Apache-2.0",
    keywords: c.keywords,
    logo: "assets/icon.png",
  })
})

test("mcp.json", () => {
  expect(read(`${P}/mcp.json`)).toEqual({ mcpServers: { determyn: { url: "https://mcp.determyn.com/mcp" } } })
})

test("marketplace", () => {
  expect(read(".cursor-plugin/marketplace.json")).toEqual({
    name: "determyn",
    owner: { name: "Determyn", email: c.author.email },
    metadata: { description: c.marketplace.description, version: c.version },
    plugins: [{ name: "determyn", source: "./plugins/cursor/determyn", description: c.description }],
  })
})

test("rule is agent-requested, never always-on", () => {
  const rule = readText(files, `${P}/rules/determyn.mdc`)
  expect(rule.startsWith("---\ndescription: ")).toBe(true)
  expect(rule).toContain("\nalwaysApply: false\n---\n")
  expect(rule).toContain("Writes wait for a yes")
  expect(rule).not.toContain("<!--")
})

test("skills are bare with spec keys only, and the package has no .mcp.json", () => {
  const { frontmatter } = parseSkillFile(readText(files, `${P}/skills/onboarding/SKILL.md`), "x")
  expect(frontmatter.name).toBe("onboarding")
  expect(frontmatter).not.toHaveProperty("disable-model-invocation")
  expect(files.has(`${P}/.mcp.json`)).toBe(false)
  expect(files.has(`${P}/assets/icon.png`)).toBe(true)
  expect(readText(files, `${P}/README.md`)).toContain("cursor://anysphere.cursor-deeplink/mcp/install")
})

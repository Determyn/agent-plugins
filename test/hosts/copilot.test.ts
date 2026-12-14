import { expect, test } from "vitest"
import { fixtureConfig as c, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const read = (p: string) => readJson(files, p)
const P = "plugins/copilot/determyn"

test("plugin.json carries Kiro's required fields", () => {
  expect(read(`${P}/plugin.json`)).toEqual({
    $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    name: "determyn",
    version: c.version,
    description: c.description,
    author: { name: "Determyn", email: c.author.email, url: "https://determyn.com" },
    homepage: "https://determyn.com",
    repository: "https://github.com/Determyn/agent-plugins",
    license: "Apache-2.0",
    keywords: c.keywords,
  })
})

test("mcp.json declares its $schema (Copilot ignores the file without it)", () => {
  expect(read(`${P}/mcp.json`)).toEqual({
    $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: { determyn: { type: "streamable-http", url: "https://mcp.determyn.com/mcp" } },
  })
})

test("marketplace", () => {
  expect(read(".github/plugin/marketplace.json")).toEqual({
    name: "determyn",
    owner: { name: "Determyn", email: c.author.email },
    metadata: { description: c.marketplace.description, version: c.version },
    plugins: [
      { name: "determyn", source: "./plugins/copilot/determyn", description: c.description, version: c.version },
    ],
  })
})

test("bare skills, README with every Copilot surface and Kiro", () => {
  expect(readText(files, `${P}/skills/onboarding/SKILL.md`)).not.toContain("disable-model-invocation")
  const readme = readText(files, `${P}/README.md`)
  for (const heading of ["### Copilot CLI", "### VS Code", "### Copilot app", "### Kiro"]) expect(readme).toContain(heading)
  expect(files.has(`${P}/.mcp.json`)).toBe(false)
})

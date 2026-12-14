import { expect, test } from "vitest"
import { fixtureConfig as c, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const read = (p: string) => readJson(files, p)
const P = "plugins/claude/determyn"

test("plugin.json, in this key order", () => {
  const manifest = read(`${P}/.claude-plugin/plugin.json`)
  const expected = {
    name: "determyn",
    displayName: "Determyn",
    version: c.version,
    description: c.description,
    author: { name: "Determyn", email: c.author.email, url: "https://determyn.com" },
    homepage: "https://determyn.com",
    repository: "https://github.com/Determyn/agent-plugins",
    license: "Apache-2.0",
    keywords: c.keywords,
    icon: "./assets/icon.png",
    documentationUrl: c.links.documentation,
    supportUrl: c.links.support,
    privacyPolicyUrl: c.links.privacyPolicy,
    termsOfServiceUrl: c.links.termsOfService,
  }
  expect(manifest).toEqual(expected)
  expect(Object.keys(manifest)).toEqual(Object.keys(expected))
})

test(".mcp.json", () => {
  expect(read(`${P}/.mcp.json`)).toEqual({
    mcpServers: { determyn: { type: "http", url: "https://mcp.determyn.com/mcp" } },
  })
})

test("marketplace names its plugin through pluginRoot so npx skills ignores it", () => {
  expect(read(".claude-plugin/marketplace.json")).toEqual({
    name: "determyn",
    owner: { name: "Determyn", email: c.author.email },
    metadata: { description: c.marketplace.description, pluginRoot: "./plugins/claude" },
    plugins: [
      { name: "determyn", source: "determyn", description: c.description, version: c.version, category: "sales" },
    ],
  })
})

test("only the Claude copy of an explicit-only skill turns off model invocation", () => {
  expect(readText(files, `${P}/skills/onboarding/SKILL.md`)).toContain("\ndisable-model-invocation: true\n")
  expect(readText(files, `${P}/skills/note-taker/SKILL.md`)).not.toContain("disable-model-invocation")
  expect(readText(files, "skills/determyn-onboarding/SKILL.md")).not.toContain("disable-model-invocation")
})

test("skills keep bare names and the icon, README and LICENSE ship", () => {
  expect(readText(files, `${P}/skills/note-taker/SKILL.md`)).toContain("name: note-taker\n")
  expect(readText(files, `${P}/skills/determyn/SKILL.md`)).toContain("`note-taker`")
  expect(files.get(`${P}/assets/icon.png`)).toBeInstanceOf(Uint8Array)
  expect(readText(files, `${P}/LICENSE`)).toContain("Apache License")
})

test("README has the install lines and 40+ words outside code", () => {
  const readme = readText(files, `${P}/README.md`)
  expect(readme).toContain("/plugin install determyn@determyn")
  expect(readme).toContain("claude plugin install determyn --marketplace Determyn/agent-plugins")
  expect(readme).toContain("Preview.")
  expect(readme).toContain("`onboarding`")
  const prose = readme.replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, "")
  expect(prose.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length).toBeGreaterThanOrEqual(40)
})

test("no hooks/, bin/ or commands/ in the package", () => {
  for (const path of files.keys())
    if (path.startsWith(`${P}/`)) expect(path.slice(P.length)).not.toMatch(/^\/(hooks|bin|commands)\//)
})

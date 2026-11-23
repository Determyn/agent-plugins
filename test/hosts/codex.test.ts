import { expect, test } from "vitest"
import { openaiYaml } from "../../generator/hosts/codex.ts"
import { buildModel } from "../../generator/model.ts"
import { generateAll } from "../../generator/generate.ts"
import { fixtureConfig as c, fixtureInput, generatedFiles, readJson, readText } from "../helpers/fixture.ts"

const files = generatedFiles()
const read = (p: string) => readJson(files, p)
const P = "plugins/codex/determyn"
const skill = (name: string) => c.skills.find((s) => s.name === name)!

test("plugin.json", () => {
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
    extensions: {
      "com.openai": {
        interface: {
          displayName: "Determyn",
          shortDescription: c.openai.shortDescription,
          longDescription: c.openai.longDescription,
          developerName: "Determyn",
          category: "Business & Operations",
          capabilities: ["Interactive", "Read", "Write"],
          websiteURL: c.links.website,
          supportURL: c.links.support,
          privacyPolicyURL: c.links.privacyPolicy,
          termsOfServiceURL: c.links.termsOfService,
          defaultPrompt: c.openai.defaultPrompts,
          brandColor: "#4B177E",
          composerIcon: "./assets/icon.png",
          logo: "./assets/icon.png",
        },
        onboardingSkill: "./skills/onboarding/SKILL.md",
      },
    },
  })
})

test("onboardingSkill only when the config sets it", () => {
  const input = fixtureInput()
  input.config = { ...input.config, openai: { ...input.config.openai, onboardingSkill: undefined } }
  const manifest = JSON.parse(generateAll(buildModel(input)).get(`${P}/plugin.json`) as string)
  expect(manifest.extensions["com.openai"]).not.toHaveProperty("onboardingSkill")
})

test("mcp.json has nothing but the schema and one streamable-http server", () => {
  expect(read(`${P}/mcp.json`)).toEqual({
    $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: { determyn: { type: "streamable-http", url: "https://mcp.determyn.com/mcp" } },
  })
})

test("openai.yaml", () => {
  expect(openaiYaml(skill("onboarding"))).toBe(
    'interface:\n  display_name: "Set up Determyn"\n  short_description: "Set up Determyn for you"\npolicy:\n  allow_implicit_invocation: false\n',
  )
  const plain = openaiYaml(skill("note-taker"))
  expect(plain).not.toContain("policy")
  expect(plain).not.toContain("products")
  expect(readText(files, `${P}/skills/onboarding/agents/openai.yaml`)).toBe(openaiYaml(skill("onboarding")))
})

test("skill copies carry spec keys only", () => {
  expect(readText(files, `${P}/skills/onboarding/SKILL.md`)).not.toContain("disable-model-invocation")
  expect(readText(files, `${P}/skills/note-taker/SKILL.md`)).toContain("name: note-taker\n")
})

test("marketplace", () => {
  expect(read(".agents/plugins/marketplace.json")).toEqual({
    name: "determyn",
    interface: { displayName: "Determyn" },
    plugins: [
      {
        name: "determyn",
        source: { source: "local", path: "./plugins/codex/determyn" },
        policy: { installation: "AVAILABLE", authentication: "ON_USE" },
        category: "Business & Operations",
      },
    ],
  })
})

test("no .mcp.json, .app.json, hooks or .codex-plugin in the package", () => {
  for (const path of files.keys())
    if (path.startsWith(`${P}/`)) expect(path.slice(P.length + 1)).not.toMatch(/^(\.mcp\.json|\.app\.json|hooks\/|\.codex-plugin\/)/)
  expect(files.has(`${P}/assets/icon.png`)).toBe(true)
  expect(readText(files, `${P}/README.md`)).toContain("codex plugin add determyn@determyn")
})

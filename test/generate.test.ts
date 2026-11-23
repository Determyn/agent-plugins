import { execFileSync } from "node:child_process"
import { expect, test } from "vitest"
import { generateAll } from "../generator/generate.ts"
import { buildModel, devUrlProblem } from "../generator/model.ts"
import { parseSkillFile, SPEC_KEYS } from "../generator/skills/frontmatter.ts"
import { fixtureInput, fixtureSkills, generatedFiles, readText, withoutTools, fixtureData } from "./helpers/fixture.ts"

const PROD = "https://mcp.determyn.com/mcp"
const DEV = "https://mcp.example.test/mcp"

test("generateAll is deterministic", () => {
  const a = generatedFiles()
  const b = generatedFiles()
  expect([...a.keys()]).toEqual([...b.keys()])
  for (const [path, content] of a) expect(b.get(path)).toEqual(content)
})

test("root skills are prefixed and cross-references follow", () => {
  const files = generatedFiles()
  const noteTaker = readText(files, "skills/determyn-note-taker/SKILL.md")
  expect(noteTaker).toContain("name: determyn-note-taker")
  expect(noteTaker).toContain("`determyn-onboarding`")
  expect(readText(files, "skills/determyn/SKILL.md")).toContain("name: determyn\n")
  expect(files.has("skills/determyn-onboarding/SKILL.md")).toBe(true)
})

test("root skill copies carry only spec keys, the license and the compatibility line", () => {
  for (const [path, text] of generatedFiles())
    if (path.startsWith("skills/") && path.endsWith("SKILL.md")) {
      const { frontmatter } = parseSkillFile(text as string, path)
      for (const key of Object.keys(frontmatter)) expect(SPEC_KEYS).toContain(key)
      expect(frontmatter.license).toBe("Apache-2.0")
      expect(frontmatter.compatibility).toBe(`Needs the Determyn MCP server (${PROD}) and a Determyn sign-in.`)
    }
})

test("if-tool blocks follow the data, and drops become notices", () => {
  const kept = buildModel(fixtureInput())
  expect(readText(generateAll(kept), "skills/determyn-note-taker/SKILL.md")).toContain("update_opportunity")
  expect(kept.notices).toEqual([])
  const model = buildModel(fixtureInput({ data: withoutTools(fixtureData(), ["update_opportunity"]) }))
  const text = readText(generateAll(model), "skills/determyn-note-taker/SKILL.md")
  expect(text).not.toContain("update_opportunity")
  expect(text).not.toContain("updates the deal")
  expect(model.notices).toEqual([
    "dropped update_opportunity in src/skills/note-taker/SKILL.md (description)",
    "dropped update_opportunity in src/skills/note-taker/SKILL.md",
  ])
})

test("dev builds use the dev URL everywhere and the prod URL nowhere", () => {
  const model = buildModel(fixtureInput(), { devMcpUrl: DEV })
  expect(model).toMatchObject({ mcpUrl: DEV, marketplaceName: "determyn-dev", dev: true })
  expect(model.version).toMatch(/-dev$/)
  const files = generateAll(model)
  let seen = 0
  for (const [, content] of files)
    if (typeof content === "string") {
      expect(content).not.toContain(PROD)
      if (content.includes(DEV)) seen++
    }
  expect(seen).toBeGreaterThan(0)
})

test("generate --dev refuses a missing, http or prod URL", () => {
  expect(devUrlProblem(undefined)).toMatch(/DETERMYN_DEV_MCP_URL/)
  expect(devUrlProblem("http://mcp.example.test/mcp")).toMatch(/https/)
  expect(devUrlProblem(PROD)).toMatch(/prod/)
  expect(devUrlProblem("https://MCP.determyn.com/other")).toMatch(/prod/)
  expect(devUrlProblem("not a url")).toMatch(/URL/)
  expect(devUrlProblem(DEV)).toBeNull()
  const run = () =>
    execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "generator/cli.ts", "generate", "--dev"], {
      env: { ...process.env, DETERMYN_DEV_MCP_URL: "http://mcp.example.test/mcp" },
      stdio: "pipe",
    })
  expect(run).toThrow(/https/)
})

test("a path produced by two hosts throws", () => {
  const model = buildModel(fixtureInput())
  const host = () => new Map([["README.md", "x\n"]])
  expect(() => generateAll(model, [host, host])).toThrow(/README\.md.*two hosts/)
})

test("a configured skill without a folder, or a folder without config, is an error", () => {
  expect(() => buildModel(fixtureInput({ skills: fixtureSkills().slice(1) }))).toThrow(/determyn.*no src\/skills/)
  const extra = { ...fixtureSkills()[0], name: "stray" }
  expect(() => buildModel(fixtureInput({ skills: [...fixtureSkills(), extra] }))).toThrow(/stray.*not configured/)
})

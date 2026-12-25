import { expect, test } from "vitest"
import { generateAll } from "../../generator/generate.ts"
import { buildModel } from "../../generator/model.ts"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"
import { readJson, realInput, readText, skillFiles } from "../helpers/fixture.ts"

const DESCRIPTION =
  "Sets up Determyn for the signed-in user when they ask for it: checks the connection and what access was granted, then reads their role, their team, the deal stages and the custom fields on accounts, contacts, leads and deals, and ends with a short summary and what to try next. Use only on request: 'set up Determyn', 'onboard me to Determyn', 'get started with Determyn', 'what can Determyn do for me'. Don't use for a daily brief, meeting prep or logging, and never start it on your own."

const files = generateAll(buildModel(await realInput()))
const CLAUDE = "plugins/claude/determyn/skills/onboarding/SKILL.md"

test("the Claude copy's description is the verbatim text; the root copy is prefixed", () => {
  expect(parseSkillFile(readText(files, CLAUDE), CLAUDE).frontmatter.description).toBe(DESCRIPTION)
  expect(readText(files, "skills/determyn-onboarding/SKILL.md")).toContain("name: determyn-onboarding\n")
})

test("disable-model-invocation in the Claude and Antigravity copies only", () => {
  for (const [path, text] of skillFiles(files, "onboarding")) {
    const flagged = parseSkillFile(text, path).frontmatter["disable-model-invocation"] === true
    expect(flagged, path).toBe(path.startsWith("plugins/claude/") || path.startsWith("plugins/antigravity/"))
  }
})

test("Codex: openai.yaml turns off implicit invocation and plugin.json names the onboarding skill", () => {
  expect(readText(files, "plugins/codex/determyn/skills/onboarding/agents/openai.yaml")).toContain(
    "policy:\n  allow_implicit_invocation: false\n",
  )
  expect(readJson(files, "plugins/codex/determyn/plugin.json").extensions["com.openai"].onboardingSkill).toBe(
    "./skills/onboarding/SKILL.md",
  )
})

test("a Gemini command exists, and the body is read-only and points at the other skills", () => {
  expect(files.has("commands/determyn/onboarding.toml")).toBe(true)
  for (const [path, text] of skillFiles(files, "onboarding")) {
    expect(text).not.toMatch(/^## Writes$/m)
    for (const tool of ["get_current_user", "list_teams", "list_users", "get_custom_field_definitions"]) expect(text).toContain(`\`${tool}\``)
    const prefixed = path.startsWith("skills/") || path.includes("gemini-agent")
    for (const skill of ["daily-brief", "meeting-prep", "log-activity"])
      expect(text).toContain(prefixed ? `\`determyn-${skill}\`` : `\`${skill}\``)
  }
})

test("the summary is capped at ten lines with a fixed shape, and shows no email address", () => {
  for (const [, text] of skillFiles(files, "onboarding")) {
    expect(text).toContain("Ten lines at most")
    expect(text).toContain("no nested bullets")
    expect(text).toContain("the user's own included")
    expect(text).toContain("Claim only what the tools you can see support")
  }
})

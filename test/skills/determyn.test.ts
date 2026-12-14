import { expect, test } from "vitest"
import { generateAll } from "../../generator/generate.ts"
import { buildModel } from "../../generator/model.ts"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"
import { readJson, realInput, readText, skillFiles } from "../helpers/fixture.ts"

const DESCRIPTION =
  "Front door for Determyn, the user's CRM. Use when a request needs the user's Determyn data (accounts, contacts, leads, deals, tasks, activities, meetings, email threads, pipeline or forecast) and no more specific Determyn skill fits, or when a Determyn tool fails to connect or is refused. It confirms the connection and who the user is, explains what Determyn holds, points to the right Determyn skill, and holds the rules every Determyn write follows. Triggers: 'in Determyn', 'in my CRM', 'look up Acme in Determyn', 'who owns the Acme deal', 'is Determyn connected'. Don't use for sales advice that needs no Determyn data, and never to send email: Determyn only drafts."

const files = generateAll(buildModel(await realInput()))
const CLAUDE = "plugins/claude/determyn/skills/determyn/SKILL.md"

test("the Claude copy's description is the verbatim text; the name is never doubled", () => {
  expect(parseSkillFile(readText(files, CLAUDE), CLAUDE).frontmatter.description).toBe(DESCRIPTION)
  expect(readText(files, "skills/determyn/SKILL.md")).toContain("name: determyn\n")
  expect(skillFiles(files, "determyn")).toHaveLength(7)
  expect(files.has("commands/determyn/determyn.toml")).toBe(false)
})

test("calls get_current_user and routes to the four skills by their rendered names in every copy", () => {
  for (const [path, text] of skillFiles(files, "determyn")) {
    expect(text).toContain("`get_current_user`")
    const prefixed = path.startsWith("skills/") || path.includes("gemini-agent")
    for (const skill of ["daily-brief", "meeting-prep", "log-activity", "onboarding"])
      expect(text, path).toContain(prefixed ? `\`determyn-${skill}\`` : `\`${skill}\``)
    expect(text).toContain("## Rules")
  }
})

test("every skill copy's references/rules.md names the prod MCP URL and the refusal words", () => {
  const rules = [...files].filter(([p]) => p.endsWith("/references/rules.md"))
  expect(rules.length).toBe(5 * 7)
  for (const [, text] of rules) {
    expect(text).toContain("server `https://mcp.determyn.com/mcp`")
    expect(text).toContain("Determyn for AI agents isn't available for your workspace yet.")
    expect(text).not.toContain("{{")
  }
})

test("the Gemini Agent package lists the five real skills, prefixed and sorted", () => {
  expect(readJson(files, "plugins/gemini-agent/determyn/.gemini-plugin/plugin.json").skills).toEqual([
    "./skills/determyn-daily-brief/SKILL.md",
    "./skills/determyn-log-activity/SKILL.md",
    "./skills/determyn-meeting-prep/SKILL.md",
    "./skills/determyn-onboarding/SKILL.md",
    "./skills/determyn/SKILL.md",
  ])
})

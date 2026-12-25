import { expect, test } from "vitest"
import { generateAll } from "../../generator/generate.ts"
import { buildModel } from "../../generator/model.ts"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"
import { realInput, readText, skillFiles } from "../helpers/fixture.ts"

const DESCRIPTION_WITH_DEAL =
  "Logs a call, meeting or email in Determyn with the follow-ups that come with it: the activity itself, changes to the deal such as next step, stage or close date, follow-up tasks, completing or snoozing a task, and an optional email draft. It finds the records, shows one preview of every change, and writes nothing until the user says yes; email is only ever drafted, never sent. Use when the user says 'log my call with Acme', 'I just met Dana, here is what we agreed', 'remind me to follow up on Friday' or 'update the deal after my call'. Don't use to read or summarize past activity, or to send an email."
const DESCRIPTION_TODAY = DESCRIPTION_WITH_DEAL.replace("changes to the deal such as next step, stage or close date, ", "").replace(
  " or 'update the deal after my call'",
  "",
)

const files = generateAll(buildModel(await realInput()))
const withDeal = generateAll(buildModel(await realInput({ withUpdateTools: true })))
const CLAUDE = "plugins/claude/determyn/skills/log-activity/SKILL.md"

test("the Claude copy's description is the verbatim text, for the profile as it is", () => {
  expect(parseSkillFile(readText(files, CLAUDE), CLAUDE).frontmatter.description).toBe(DESCRIPTION_TODAY)
  expect(parseSkillFile(readText(withDeal, CLAUDE), CLAUDE).frontmatter.description).toBe(DESCRIPTION_WITH_DEAL)
})

test("the root copy is prefixed and every package has a copy", () => {
  expect(readText(files, "skills/determyn-log-activity/SKILL.md")).toContain("name: determyn-log-activity\n")
  expect(skillFiles(files, "log-activity")).toHaveLength(7)
  expect(files.has("commands/determyn/log-activity.toml")).toBe(true)
})

test("has the Writes section and names only profile write tools", () => {
  for (const [, text] of skillFiles(files, "log-activity")) {
    expect(text).toMatch(/^## Writes$/m)
    for (const tool of ["create_activity", "create_task", "complete_or_snooze_task", "create_email_draft", "find_records", "search_contacts"])
      expect(text).toContain(`\`${tool}\``)
  }
})

test("without update_opportunity, every copy loses the deal step and the description clause", () => {
  for (const [, text] of skillFiles(files, "log-activity")) {
    expect(text).not.toContain("update_opportunity")
    expect(text).not.toContain("changes to the deal")
    expect(text).not.toContain("update the deal after my call")
  }
})

test("with it, the deal step is there in every copy", () => {
  for (const [, text] of skillFiles(withDeal, "log-activity")) {
    expect(text).toContain("`update_opportunity`")
    expect(text).toContain("changes to the deal")
    expect(text).toContain("update the deal after my call")
  }
})

test("without create_email_draft, the draft steps are gone", async () => {
  const noDraft = generateAll(buildModel(await realInput({ withoutTools: ["create_email_draft"] })))
  for (const [, text] of skillFiles(noDraft, "log-activity")) expect(text).not.toContain("create_email_draft")
})

test("every copy says the request is never the yes: in the write steps, in the rules and for a single change", () => {
  for (const [, text] of skillFiles(files, "log-activity")) {
    expect(text).toMatch(/^3\. Ask "yes \/ edit \/ skip"\. .*The request is never the yes/m)
    expect(text).toMatch(/^- \*\*Reads run freely\. Writes wait for a yes\.\*\* .*The request is never the yes/m)
    expect(text).toContain("A request for a single change")
  }
})

test("a read request is answered and not logged, and a task is read back with search_tasks", () => {
  for (const [, text] of skillFiles(files, "log-activity")) {
    expect(text).toContain("that is a read, not a log")
    expect(text).toContain("don't offer to log anything")
    expect(text).toContain("`search_tasks` for a task")
    expect(text).toMatch(/A company, a deal or a person by name: `find_records`/)
  }
})

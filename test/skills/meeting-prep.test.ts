import { expect, test } from "vitest"
import { generateAll } from "../../generator/generate.ts"
import { buildModel } from "../../generator/model.ts"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"
import { realInput, readText, skillFiles } from "../helpers/fixture.ts"

const DESCRIPTION =
  "Prepares the user for a meeting with what Determyn knows: who is attending and their roles on the deal, the account and deal as they stand, Determyn's stored brief, recent activity and email, open tasks, and a few questions worth asking, each with a link to the record. Read-only. Use when the user says 'prep me for my next meeting', 'prepare me for my call with Acme', 'what should I know before I meet Dana' or names a meeting today or later. Don't use for the whole day's agenda, or to log what happened after the meeting."

const files = generateAll(buildModel(await realInput()))
const CLAUDE = "plugins/claude/determyn/skills/meeting-prep/SKILL.md"

test("the Claude copy's description is the verbatim text; the root copy is prefixed", () => {
  expect(parseSkillFile(readText(files, CLAUDE), CLAUDE).frontmatter.description).toBe(DESCRIPTION)
  expect(readText(files, "skills/determyn-meeting-prep/SKILL.md")).toContain("name: determyn-meeting-prep\n")
  expect(skillFiles(files, "meeting-prep")).toHaveLength(7)
})

test("names its read tools, writes nothing, and offers log-activity by its rendered name", () => {
  for (const [path, text] of skillFiles(files, "meeting-prep")) {
    for (const tool of ["get_today_meetings", "find_records", "search_contacts", "get_contact", "get_opportunity_contact_roles", "get_account", "get_opportunity", "get_entity_summary", "search_activities", "get_call_details", "list_email_threads", "search_tasks"])
      expect(text).toContain(`\`${tool}\``)
    expect(text).not.toMatch(/^## Writes$/m)
    expect(text).toContain(path.startsWith("skills/") || path.includes("gemini-agent") ? "`determyn-log-activity`" : "`log-activity`")
  }
})

test("with search_tasks removed, the open-tasks step is gone from every copy", async () => {
  const out = generateAll(buildModel(await realInput({ withoutTools: ["search_tasks"] })))
  for (const [, text] of skillFiles(out, "meeting-prep")) {
    expect(text).not.toContain("search_tasks")
    expect(text).not.toContain("**Open tasks:**")
  }
})

test("with both email tools removed, the email step is gone", async () => {
  const out = generateAll(buildModel(await realInput({ withoutTools: ["list_email_threads", "get_email_thread"] })))
  for (const [, text] of skillFiles(out, "meeting-prep")) {
    expect(text).not.toContain("list_email_threads")
    expect(text).not.toContain("**Recent email:**")
    expect(text).toContain("email wasn't checked")
  }
})

test("reads the account and the deal themselves, links every record, and names who can grant the audit log", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toContain("- **Account:** `get_account`.")
    expect(text).toContain("- **Deal:** `get_opportunity`, even when a search already listed the deal")
    expect(text).toContain("say that no role is recorded")
    expect(text).toContain("Link every record you name")
    expect(text).toContain("the deal's own history, not the audit log")
  }
})

test("reads every attendee and ties each role to a person by its contact ID", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toContain("every attendee Determyn has as a contact with `get_contact`, one call each")
    expect(text).toContain("Each role comes back with a `contactId` and no name")
    expect(text).toContain("A role you can't match belongs to nobody you can name")
  }
})

test("offers log-activity inside the prep and ends with a check of reads, links and roles", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toMatch(/^- \*\*After:\*\* one line offering `(determyn-)?log-activity`/m)
    expect(text).toContain("## 4. Check before you send")
    expect(text).toContain("the ones mentioned in passing too")
    expect(text).not.toContain("Afterwards, offer")
  }
})

test("opens with a line linking the account and the deal, and gives every other name a place", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toContain("One screen, in this order:")
    expect(text).toContain("- **First line:** the meeting's title, its date and time, then the account and the deal as links")
    expect(text).toContain("- **Also named:** everyone else the prep mentions who isn't attending")
    expect(text).toContain("- **A person** you name anywhere is under Who or Also named.")
    expect(text).toContain("- **A group of records**")
    expect(text).toContain("is a list of links: up to five, then how many more")
    expect(text).toContain("never a bare name")
  }
})

test("gives Determyn's stored brief its own line, present or not", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toContain("- **Determyn's brief:** what the stored brief says, in a line or two, and how fresh it is. If there is none, say so.")
  }
})

test("the closing check covers the first line, the names and the time zone", () => {
  for (const [, text] of skillFiles(files, "meeting-prep")) {
    expect(text).toContain("- The first line links the account and the deal.")
    expect(text).toContain("- Read your draft once for names:")
    expect(text).toContain("converted from the UTC timestamp the tool returned")
  }
})

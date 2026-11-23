import { expect, test } from "vitest"
import { buildModel } from "../generator/model.ts"
import { referenceDataIssues, referenceNotices, renderReferences, ReferenceDataError, SOURCES } from "../generator/references.ts"
import { generateAll } from "../generator/generate.ts"
import { fixtureData, fixtureInput, fixtureSkills, readText, realInput } from "./helpers/fixture.ts"

const data = fixtureData()
const issues = (patch: Partial<typeof SOURCES>, d = data) => referenceDataIssues(d, { ...SOURCES, ...patch }).join("\n")

test("the real sources pass on the fixture data and on data/", async () => {
  expect(referenceDataIssues(data)).toEqual([])
  expect(referenceDataIssues((await realInput()).data)).toEqual([])
})

test("a profile tool without a guide line", () => {
  const extra = { ...data.tools[0], name: "get_widget" }
  expect(issues({}, { ...data, tools: [...data.tools, extra] })).toContain("get_widget")
})

test("a guide line for a tool outside the profile is a notice, not an error", () => {
  const sources = { ...SOURCES, toolGuide: { ...SOURCES.toolGuide, get_widgets: "x" } }
  expect(referenceDataIssues(data, sources)).toEqual([])
  expect(referenceNotices(data, sources)).toEqual(["tool-guide: get_widgets isn't in the profile; its line is unused"])
  const model = buildModel(fixtureInput())
  renderReferences(model, (b) => b, sources)
  expect(model.notices).toContain("tool-guide: get_widgets isn't in the profile; its line is unused")
  expect(referenceNotices(data)).toEqual([]) // held-back tools stay quiet
})

test("a missing stage label", () => {
  const { CLOSED_LOST: _, ...rest } = SOURCES.stageLabels
  expect(issues({ stageLabels: rest })).toContain("CLOSED_LOST")
})

test("a lead status label for a value that doesn't exist", () => {
  expect(issues({ leadStatusLabels: { ...SOURCES.leadStatusLabels, LOST: "Lost" } })).toContain("LOST")
})

test("a Today rule key mismatch", () => {
  expect(issues({ todayRules: SOURCES.todayRules.slice(1) })).toContain("TASK_DUE")
})

test("an unknown enum in the data model", () => {
  const bad = [...SOURCES.dataModel, { record: "Widget", summary: "x", enums: ["widgetKind"] }]
  expect(issues({ dataModel: bad })).toContain("widgetKind")
})

test("renderReferences throws ReferenceDataError on bad data", () => {
  const model = buildModel(fixtureInput())
  model.data = { ...model.data, todayRuleKeys: ["TASK_DUE"] }
  expect(() => renderReferences(model, (b) => b)).toThrow(ReferenceDataError)
})

test("tools.md groups by scope, marks writes and extra scopes", () => {
  const tools = renderReferences(buildModel(fixtureInput()), (b) => b).get("tools")!
  expect(tools).toMatch(/^These are the tools you may see\./)
  const section = (scope: string) => tools.split(`## \`${scope}\``)[1].split("\n## ")[0]
  expect(section("crm.read")).toContain("`get_today_work_items` · reads ·")
  expect(section("crm.write")).toContain("`create_task` · writes ·")
  expect(section("email.draft")).toContain("`suggest_email` · reads · also needs `email.read` ·")
  expect(tools.indexOf("## `crm.read`")).toBeLessThan(tools.indexOf("## `admin.read`"))
})

test("stages.md lists every stage label in pipeline order", () => {
  const stages = renderReferences(buildModel(fixtureInput()), (b) => b).get("stages")!
  expect(stages).toContain("`PROPOSAL_PRICE_QUOTE` | Proposal / Quote")
  expect(stages.indexOf("PROSPECTING")).toBeLessThan(stages.indexOf("CLOSED_WON"))
})

test("today-rules.md has the band order and every rule", () => {
  const rules = renderReferences(buildModel(fixtureInput()), (b) => b).get("today-rules")!
  expect(rules).toContain("1. Overdue and due-today tasks, plus a one-on-one today.")
  for (const key of data.todayRuleKeys) expect(rules).toContain(`\`${key}\``)
})

test("skills get copies of the references they name", () => {
  const skills = fixtureSkills()
  const input = fixtureInput({ skills })
  input.config = {
    ...input.config,
    skills: input.config.skills.map((s) => (s.name === "determyn" ? { ...s, references: ["rules", "tools"] } : s)),
  }
  const files = generateAll(buildModel(input))
  expect(readText(files, "skills/determyn/references/tools.md")).toContain("`find_records`")
  expect(files.has("skills/determyn/references/rules.md")).toBe(true)
  expect(files.has("skills/determyn-onboarding/references/tools.md")).toBe(false)
})

import { dataModel, type RecordModel } from "../src/references/data-model.ts"
import { leadStatusLabels, stageLabels } from "../src/references/labels.ts"
import { bandOrder, todayRules, type TodayRule } from "../src/references/today-rules.ts"
import { heldBack, toolGuide } from "../src/references/tool-guide.ts"
import { ISSUED_SCOPES, type ReferenceId } from "./config-types.ts"
import { isWriteTool, type SourceData } from "./data.ts"
import { notice, templateVars, type Model } from "./model.ts"
import { renderTemplate } from "./skills/template.ts"

export class ReferenceDataError extends Error {
  issues: string[]
  constructor(issues: string[]) {
    super(`src/references/ doesn't match data/:\n${issues.map((i) => `  ${i}`).join("\n")}`)
    this.name = "ReferenceDataError"
    this.issues = issues
  }
}

export interface ReferenceSources {
  toolGuide: Record<string, string>
  heldBack: string[]
  stageLabels: Record<string, string>
  leadStatusLabels: Record<string, string>
  todayRules: TodayRule[]
  bandOrder: string[]
  dataModel: RecordModel[]
}
export const SOURCES: ReferenceSources = {
  toolGuide,
  heldBack,
  stageLabels,
  leadStatusLabels,
  todayRules,
  bandOrder,
  dataModel,
}

function sameKeys(what: string, actual: string[], expected: string[] | undefined): string[] {
  if (!expected) return [`${what}: data/enums.json has no such enum`]
  return [
    ...expected.filter((k) => !actual.includes(k)).map((k) => `${what}: no entry for ${k}`),
    ...actual.filter((k) => !expected.includes(k)).map((k) => `${what}: ${k} isn't a value in data/`),
  ]
}

export function referenceDataIssues(data: SourceData, sources: ReferenceSources = SOURCES): string[] {
  const tools = data.tools.map((t) => t.name)
  const guided = Object.keys(sources.toolGuide)
  return [
    ...tools.filter((t) => !guided.includes(t)).map((t) => `tool-guide: no line for profile tool ${t}`),
    ...sameKeys("labels.stageLabels", Object.keys(sources.stageLabels), data.enums.stage),
    ...sameKeys("labels.leadStatusLabels", Object.keys(sources.leadStatusLabels), data.enums.leadStatus),
    ...sameKeys("today-rules", sources.todayRules.map((r) => r.key), data.todayRuleKeys),
    ...sources.dataModel.flatMap((r) =>
      r.enums.filter((e) => !data.enums[e]).map((e) => `data-model: ${r.record} names unknown enum ${e}`),
    ),
  ]
}

// A guide line for a tool outside the profile (cut, or a typo) is reported, never fatal:
// a profile that loses a tool must still generate, with its if-tool blocks dropped.
export function referenceNotices(data: SourceData, sources: ReferenceSources = SOURCES): string[] {
  const tools = data.tools.map((t) => t.name)
  return Object.keys(sources.toolGuide)
    .filter((t) => !tools.includes(t) && !sources.heldBack.includes(t))
    .map((t) => `tool-guide: ${t} isn't in the profile; its line is unused`)
}

function toolsMd(data: SourceData, sources: ReferenceSources): string {
  const out = [
    "These are the tools you may see. Which ones you actually have depends on what the user granted; if one is missing, follow `rules.md`.",
  ]
  for (const scope of ISSUED_SCOPES) {
    const tools = data.tools.filter((t) => t.requiredScope === scope)
    if (!tools.length) continue
    out.push("", `## \`${scope}\``, "")
    for (const tool of tools) {
      const also = tool.scopesNeeded.filter((s) => s !== scope)
      const parts = [`\`${tool.name}\``, isWriteTool(tool) ? "writes" : "reads"]
      if (also.length) parts.push(`also needs ${also.map((s) => `\`${s}\``).join(", ")}`)
      out.push(`- ${[...parts, sources.toolGuide[tool.name]].join(" · ")}`)
    }
  }
  return out.join("\n") + "\n"
}

function stagesMd(data: SourceData, sources: ReferenceSources): string {
  const closed = (v: string) => (v.startsWith("CLOSED_") ? "closed" : "open")
  return [
    "# Deal stages and lead statuses",
    "",
    "Say the label to the user; pass the value to a tool.",
    "",
    "## Deal stages, in pipeline order",
    "",
    "| Value | Label | Open or closed |",
    "| --- | --- | --- |",
    ...data.enums.stage.map((v) => `| \`${v}\` | ${sources.stageLabels[v]} | ${closed(v)} |`),
    "",
    "## Lead statuses",
    "",
    "| Value | Label |",
    "| --- | --- |",
    ...data.enums.leadStatus.map((v) => `| \`${v}\` | ${sources.leadStatusLabels[v]} |`),
    "",
  ].join("\n")
}

function todayRulesMd(sources: ReferenceSources): string {
  return [
    "# Do today",
    "",
    "`get_today_work_items` returns the user's Do today list in this order. Each item comes from one rule below.",
    "",
    "## Bands, first to last",
    "",
    ...sources.bandOrder.map((b, i) => `${i + 1}. ${b}`),
    "",
    "## Rules",
    "",
    "| Rule | Kind | Band | For | Shows when | Drops off after | Actions |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...sources.todayRules.map(
      (r) =>
        `| \`${r.key}\` | ${r.kind} | ${r.band} | ${r.forWhom} | ${r.showsWhen} | ${r.maxAge} | ${r.actions.join(", ")} |`,
    ),
    "",
  ].join("\n")
}

function dataModelMd(data: SourceData, sources: ReferenceSources): string {
  const out = ["# Determyn's records", "", "What the tools return, and the values each field can take."]
  for (const r of sources.dataModel) {
    out.push("", `## ${r.record}`, "", r.summary)
    if (r.enums.length) {
      out.push("")
      for (const e of r.enums) out.push(`- \`${e}\`: ${data.enums[e].map((v) => `\`${v}\``).join(", ")}`)
    }
  }
  return out.join("\n") + "\n"
}

// Markdown for each reference id; `skill` renders a skill's name as the host shows it.
export function renderReferences(
  model: Model,
  skill: (bare: string) => string,
  sources: ReferenceSources = SOURCES,
): Map<ReferenceId, string> {
  const issues = referenceDataIssues(model.data, sources)
  if (issues.length) throw new ReferenceDataError(issues)
  for (const n of referenceNotices(model.data, sources)) notice(model, n)
  const rules = model.partials.get("rules")
  if (rules === undefined) throw new ReferenceDataError(["src/partials/rules.md is missing"])
  const ctx = {
    tools: new Set(model.data.tools.map((t) => t.name)),
    skill,
    partials: model.partials,
    vars: templateVars(model),
    onDrop: (tools: string[], where: string) => notice(model, `dropped ${tools.join(", ")} in ${where}`),
  }
  return new Map<ReferenceId, string>([
    ["rules", renderTemplate(rules, ctx, "src/partials/rules.md")],
    ["tools", toolsMd(model.data, sources)],
    ["data-model", dataModelMd(model.data, sources)],
    ["stages", stagesMd(model.data, sources)],
    ["today-rules", todayRulesMd(sources)],
  ])
}

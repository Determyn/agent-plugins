import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv, type ErrorObject } from "ajv"
import { dottedPath } from "./config.ts"
import type { Scope } from "./config-types.ts"

export interface ToolHints {
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}
export interface ProfileTool {
  name: string
  title: string
  requiredScope: Scope
  scopesNeeded: Scope[] // every scope the tool needs, from the manifest
  annotations: ToolHints
}
export interface SourceData {
  tools: ProfileTool[]
  toolsSource: { commit: string }
  enums: Record<string, string[]>
  enumsSource: { commit: string }
  todayRuleKeys: string[]
  todayRulesSource: { commit: string }
}

export class DataError extends Error {
  issues: string[]
  constructor(issues: string[]) {
    super(`data/ is invalid:\n${issues.map((i) => `  ${i}`).join("\n")}`)
    this.name = "DataError"
    this.issues = issues
  }
}

// The reviewed allowlist: a tool reaches the packages only after it is added here in a pull request,
// and every tool listed must be in the synced profile.
export const PROFILE_TOOLS: readonly string[] = [
  "get_account",
  "get_contact",
  "search_contacts",
  "get_opportunity",
  "search_opportunities",
  "get_opportunity_contact_roles",
  "get_opportunity_change_events",
  "search_activities",
  "get_call_details",
  "create_activity",
  "search_tasks",
  "get_task_queue",
  "create_task",
  "get_entity_summary",
  "list_email_threads",
  "get_email_thread",
  "suggest_email",
  "get_current_user",
  "list_users",
  "list_teams",
  "get_pipeline_health",
  "query_metric",
  "list_metric_definitions",
  "get_custom_field_definitions",
  "list_audit_log",
  "get_today_work_items",
  "get_today_meetings",
  "get_today_signals",
  "list_deals",
  "get_forecast",
  "find_records",
  "complete_or_snooze_task",
  "create_email_draft",
  "list_change_batches",
]

// A second check that holds even against the allowlist: deletes, sends, bulk edits, paid refreshes
// and calendar writes never belong in an outside agent's profile.
export const NEVER_IN_PROFILE: readonly RegExp[] = [
  /^delete_/,
  /^send_/,
  /^bulk_/,
  /^refresh_/,
  /^regenerate_/,
  /^(create|update|delete)_calendar/,
]

export const DATA_FILES = {
  tools: "tool-manifest.json",
  enums: "enums.json",
  rules: "today-rule-keys.json",
} as const

const ajv = new Ajv({ allErrors: true, strict: true, verbose: true })
const validators = Object.fromEntries(
  Object.entries(DATA_FILES).map(([key, file]) => {
    const path = join(import.meta.dirname, "schemas", "source-data", file.replace(".json", ".schema.json"))
    return [key, ajv.compile(JSON.parse(readFileSync(path, "utf8")))]
  }),
) as Record<keyof typeof DATA_FILES, ReturnType<typeof ajv.compile>>

function describe(file: string, errors: ErrorObject[] | null | undefined): string[] {
  return (errors ?? []).map((e) => {
    const got = e.keyword === "enum" || e.keyword === "pattern" ? ` (got ${JSON.stringify(e.data)})` : ""
    return `${file}: ${dottedPath(e.instancePath) || "(root)"}: ${e.message}${got}`
  })
}

export function isWriteTool(tool: ProfileTool): boolean {
  return !tool.annotations.readOnlyHint
}

function profileIssues(tools: ProfileTool[], allowlist: readonly string[]): string[] {
  const issues: string[] = []
  const seen = new Set<string>()
  for (const tool of tools) {
    if (seen.has(tool.name)) issues.push(`${DATA_FILES.tools}: ${tool.name} is listed twice`)
    seen.add(tool.name)
    if (NEVER_IN_PROFILE.some((re) => re.test(tool.name)))
      issues.push(`${DATA_FILES.tools}: ${tool.name} is never in the profile`)
    else if (!allowlist.includes(tool.name))
      issues.push(`${DATA_FILES.tools}: ${tool.name} isn't on the reviewed allowlist (PROFILE_TOOLS in generator/data.ts)`)
    if (!tool.scopesNeeded.includes(tool.requiredScope))
      issues.push(`${DATA_FILES.tools}: ${tool.name} scopesNeeded leaves out its requiredScope ${tool.requiredScope}`)
  }
  for (const name of allowlist)
    if (!seen.has(name) && !NEVER_IN_PROFILE.some((re) => re.test(name)))
      issues.push(`${DATA_FILES.tools}: ${name} is on the allowlist but not in the profile`)
  return issues
}

// Ajv-validates the three synced files, then the profile guards: the allowlist and the deny patterns.
export function loadSourceData(dataDir: string, allowlist: readonly string[] = PROFILE_TOOLS): SourceData {
  const issues: string[] = []
  const read = (key: keyof typeof DATA_FILES) => {
    const file = DATA_FILES[key]
    let json: any
    try {
      json = JSON.parse(readFileSync(join(dataDir, file), "utf8"))
    } catch (e) {
      issues.push(`${file}: ${(e as Error).message}`)
      return undefined
    }
    if (!validators[key](json)) {
      issues.push(...describe(file, validators[key].errors))
      return undefined
    }
    return json
  }
  const tools = read("tools")
  const enums = read("enums")
  const rules = read("rules")
  if (tools) issues.push(...profileIssues(tools.tools, allowlist))
  if (issues.length) throw new DataError(issues)
  return {
    tools: tools.tools,
    toolsSource: tools.source,
    enums: enums.enums,
    enumsSource: enums.source,
    todayRuleKeys: rules.ruleKeys,
    todayRulesSource: rules.source,
  }
}

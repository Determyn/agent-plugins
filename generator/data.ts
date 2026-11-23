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

// Tools that never belong in an outside agent's profile: deletes, sends, bulk edits, paid refreshes.
export const NEVER_IN_PROFILE: readonly RegExp[] = [/^delete_/, /^send_/, /^bulk_/, /^refresh_/]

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

function profileIssues(tools: ProfileTool[]): string[] {
  const issues: string[] = []
  const seen = new Set<string>()
  for (const tool of tools) {
    if (seen.has(tool.name)) issues.push(`${DATA_FILES.tools}: ${tool.name} is listed twice`)
    seen.add(tool.name)
    if (NEVER_IN_PROFILE.some((re) => re.test(tool.name)))
      issues.push(`${DATA_FILES.tools}: ${tool.name} is never in the profile`)
    if (!tool.scopesNeeded.includes(tool.requiredScope))
      issues.push(`${DATA_FILES.tools}: ${tool.name} scopesNeeded leaves out its requiredScope ${tool.requiredScope}`)
  }
  return issues
}

// Ajv-validates the three synced files, then the profile guards.
export function loadSourceData(dataDir: string): SourceData {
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
  if (tools) issues.push(...profileIssues(tools.tools))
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

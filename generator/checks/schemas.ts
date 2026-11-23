import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Ajv, type ValidateFunction } from "ajv"
import { Ajv2020 } from "ajv/dist/2020.js"
import { dottedPath } from "../config.ts"
import type { FileMap } from "../files.ts"
import type { Issue } from "../issues.ts"

const DIR = join(import.meta.dirname, "..", "schemas")
const readSchema = (path: string) => JSON.parse(readFileSync(join(DIR, path), "utf8"))
const sources = readSchema("vendor/SOURCES.json").files as Record<string, { draft: string }>

// Ajv stays the only dependency: two formats by hand instead of ajv-formats.
function withFormats<T extends Ajv>(ajv: T): T {
  ajv.addFormat("uri", (s: string) => URL.canParse(s))
  ajv.addFormat("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  return ajv
}
const vendored = { d2020: withFormats(new Ajv2020({ allErrors: true, strict: false })), d07: withFormats(new Ajv({ allErrors: true, strict: false })) }
const ours = withFormats(new Ajv({ allErrors: true, strict: true }))

const compiled = new Map<string, ValidateFunction>()
function validator(name: string): ValidateFunction {
  let fn = compiled.get(name)
  if (!fn) {
    if (name.startsWith("vendor/")) {
      const file = name.slice("vendor/".length)
      const ajv = sources[file]?.draft === "2020-12" ? vendored.d2020 : vendored.d07
      fn = ajv.compile(readSchema(name))
    } else fn = ours.compile(readSchema(name))
    compiled.set(name, fn)
  }
  return fn
}

// Generated path pattern → the schemas it must pass.
export const SCHEMA_MAP: [RegExp, string[]][] = [
  [/^plugins\/codex\/[^/]+\/plugin\.json$/, ["vendor/agent-plugins-1.0.0-plugin.json"]],
  [/^plugins\/copilot\/[^/]+\/plugin\.json$/, ["vendor/agent-plugins-1.0.0-plugin.json", "kiro-power.schema.json"]],
  [/^plugins\/(codex|copilot)\/[^/]+\/mcp\.json$/, ["vendor/agent-plugins-1.0.0-mcp.json"]],
  [/^plugins\/cursor\/[^/]+\/\.cursor-plugin\/plugin\.json$/, ["vendor/cursor-plugin.json"]],
  [/^\.cursor-plugin\/marketplace\.json$/, ["vendor/cursor-marketplace.json"]],
  [/^plugins\/(antigravity|gemini-agent)\/[^/]+\/\.(antigravity|gemini)-plugin\/plugin\.json$/, ["vendor/antigravity-plugin-v1.json"]],
  [/^server\.json$/, ["vendor/mcp-server-2025-12-11.json"]],
]

export function checkSchemas(files: FileMap): Issue[] {
  const issues: Issue[] = []
  const matched = new Set<RegExp>()
  for (const [path, content] of files) {
    for (const [pattern, schemas] of SCHEMA_MAP) {
      if (!pattern.test(path)) continue
      matched.add(pattern)
      const json = JSON.parse(content as string)
      for (const schema of schemas) {
        const validate = validator(schema)
        if (validate(json)) continue
        for (const e of validate.errors ?? [])
          issues.push({
            path,
            rule: `schema:${schema.replace(/^vendor\//, "")}`,
            message: `${dottedPath(e.instancePath) || "(root)"}: ${e.message}${e.params && "additionalProperty" in e.params ? ` (${e.params.additionalProperty})` : ""}`,
          })
      }
    }
  }
  for (const [pattern] of SCHEMA_MAP)
    if (!matched.has(pattern)) issues.push({ path: String(pattern), rule: "schema", message: "no generated file matched" })
  return issues
}

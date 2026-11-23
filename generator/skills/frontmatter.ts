// A strict YAML subset that strictyaml (used by skills-ref) also accepts.
export const SPEC_KEYS = [
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
] as const
const SOURCE_KEYS = ["name", "description", "license"]
const KEY_ORDER = [
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
  "disable-model-invocation",
] as const
const ALWAYS_QUOTED = new Set(["description", "compatibility"])

export interface Frontmatter {
  name: string
  description: string
  license?: string
  compatibility?: string
  metadata?: Record<string, string>
  "allowed-tools"?: string
  "disable-model-invocation"?: true
}

export class FrontmatterError extends Error {
  path: string
  line: number
  constructor(path: string, line: number, message: string) {
    super(`${path}:${line}: ${message}`)
    this.name = "FrontmatterError"
    this.path = path
    this.line = line
  }
}

const BARE = /^[A-Za-z0-9][A-Za-z0-9.+-]*$/
const KEY_LINE = /^([a-z][a-z0-9-]*):(?: (.*))?$/

function parseValue(raw: string, path: string, line: number): string | true {
  if (raw === "true") return true
  if (raw.startsWith('"')) {
    try {
      const value = JSON.parse(raw)
      if (typeof value === "string") return value
    } catch {
      // fall through to the error
    }
    throw new FrontmatterError(path, line, "a quoted value must be one JSON double-quoted string")
  }
  if (BARE.test(raw)) return raw
  throw new FrontmatterError(path, line, `unsupported value ${JSON.stringify(raw)}; use a JSON double-quoted string`)
}

export function parseSkillFile(
  text: string,
  path: string,
  opts: { source?: boolean } = {},
): { frontmatter: Frontmatter; body: string } {
  const lines = text.split("\n")
  if (lines[0] !== "---") throw new FrontmatterError(path, 1, "the file must start with a --- line")
  const close = lines.indexOf("---", 1)
  if (close < 0) throw new FrontmatterError(path, 1, "no closing --- line")
  const allowed: readonly string[] = opts.source ? SOURCE_KEYS : KEY_ORDER
  const fm: Record<string, unknown> = {}
  let inMetadata = false
  for (let i = 1; i < close; i++) {
    const line = lines[i]
    const n = i + 1
    if (inMetadata && line.startsWith("  ")) {
      const m = KEY_LINE.exec(line.slice(2))
      if (!m || m[2] === undefined) throw new FrontmatterError(path, n, "metadata lines are `  key: value`")
      const value = parseValue(m[2], path, n)
      if (value === true) throw new FrontmatterError(path, n, "metadata values are strings")
      ;(fm.metadata as Record<string, string>)[m[1]] = value
      continue
    }
    inMetadata = false
    const m = KEY_LINE.exec(line)
    if (!m) throw new FrontmatterError(path, n, `not a \`key: value\` line: ${JSON.stringify(line)}`)
    const [, key, raw] = m
    if (!allowed.includes(key))
      throw new FrontmatterError(
        path,
        n,
        opts.source ? `source skills may set only ${SOURCE_KEYS.join(", ")}; found ${key}` : `unknown key ${key}`,
      )
    if (key in fm) throw new FrontmatterError(path, n, `${key} is set twice`)
    if (key === "metadata") {
      if (raw !== undefined) throw new FrontmatterError(path, n, "metadata takes indented lines below it")
      fm.metadata = {}
      inMetadata = true
      continue
    }
    if (raw === undefined) throw new FrontmatterError(path, n, `${key} has no value`)
    const value = parseValue(raw, path, n)
    if (key === "disable-model-invocation" ? value !== true : value === true)
      throw new FrontmatterError(path, n, `${key} has the wrong type`)
    fm[key] = value
  }
  if (typeof fm.name !== "string") throw new FrontmatterError(path, 1, "name is required")
  if (typeof fm.description !== "string") throw new FrontmatterError(path, 1, "description is required")
  return { frontmatter: fm as unknown as Frontmatter, body: lines.slice(close + 1).join("\n") }
}

function formatValue(key: string, value: string | true): string {
  if (value === true) return "true"
  return !ALWAYS_QUOTED.has(key) && BARE.test(value) && value !== "true" ? value : JSON.stringify(value)
}

export function serializeSkillFile(frontmatter: Frontmatter, body: string): string {
  const out = ["---"]
  for (const key of KEY_ORDER) {
    const value = frontmatter[key]
    if (value === undefined) continue
    if (key === "metadata") {
      out.push("metadata:")
      for (const [k, v] of Object.entries(value as Record<string, string>)) out.push(`  ${k}: ${JSON.stringify(v)}`)
    } else out.push(`${key}: ${formatValue(key, value as string | true)}`)
  }
  out.push("---")
  return `${out.join("\n")}\n${body}`
}

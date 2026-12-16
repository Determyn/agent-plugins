// Maintainers only: copies the public-safe parts of Determyn's private checkouts into data/.
// The checkouts are arguments (a repository or a service folder inside one); nothing here names a private repo, host or path.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { pathToFileURL } from "node:url"
import { DATA_FILES, loadSourceData, PROFILE_TOOLS, type ProfileTool } from "../generator/data.ts"

export interface SyncOptions {
  mcpDir: string
  mcpRef: string
  backendDir: string
  backendRef: string
  out: string
  allowlist?: readonly string[] // the reviewed profile; PROFILE_TOOLS unless a test passes its own
}

const COMMENT = "Synced from Determyn's private side by npm run sync:data. Don't edit by hand."
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n"
const git = (dir: string, args: string[]) =>
  execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })

export function resolveSha(dir: string, ref: string): string {
  return git(dir, ["rev-parse", "--verify", `${ref}^{commit}`]).trim()
}

// "./" reads the path from `dir`, so a checkout may be a repository's root or a folder inside it.
export function readAtRef(dir: string, sha: string, path: string): string {
  return git(dir, ["show", `${sha}:./${path}`])
}

// Keeps the outside profile (profile: true), in manifest order, without internal fields.
export function filterManifest(manifest: unknown): ProfileTool[] {
  const tools = (manifest as { tools?: unknown }).tools
  if (!Array.isArray(tools)) throw new Error("tool-manifest.json has no tools array")
  const flagged = tools.filter((t) => typeof t?.profile === "boolean")
  if (flagged.length === 0) throw new Error("tool-manifest.json has no profile fields; sync from a manifest that has them")
  const unflagged = tools.filter((t) => typeof t?.profile !== "boolean")
  if (unflagged.length)
    throw new Error(
      `tool-manifest.json: ${unflagged.map((t) => t?.name).join(", ")} without a profile field (profile on some tools only)`,
    )
  return tools
    .filter((t) => t.profile === true)
    .map((t) => ({
      name: t.name,
      title: t.title,
      requiredScope: t.requiredScope,
      scopesNeeded: t.scopesNeeded,
      annotations: t.annotations,
    }))
}

const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "")

// `export const xEnum = z.enum([...])` literals only; derived enums are skipped.
export function parseEnums(source: string): Record<string, string[]> {
  const enums: Record<string, string[]> = {}
  for (const m of stripComments(source).matchAll(/export const (\w+)Enum = z\.enum\(\[([^\]]*)\]\)/g))
    enums[m[1]] = [...m[2].matchAll(/'([^']*)'|"([^"]*)"/g)].map((v) => v[1] ?? v[2])
  return enums
}

export function findRuleKeyFile(dir: string, sha: string): string {
  let out = ""
  try {
    out = git(dir, ["grep", "-l", "-F", "public enum RuleKey {", sha, "--", "*.java"])
  } catch {
    // git grep exits 1 when nothing matches
  }
  const files = out.split("\n").filter(Boolean).map((line) => line.slice(sha.length + 1))
  if (files.length !== 1) throw new Error(`expected one file declaring the RuleKey enum, found ${files.length}`)
  return files[0]
}

// The enum's constants: identifiers at depth 0 before its first top-level ";".
export function parseRuleKeys(java: string): string[] {
  const source = stripComments(java)
  const start = source.indexOf("public enum RuleKey {")
  if (start < 0) throw new Error("no RuleKey enum in the file")
  const keys: string[] = []
  let depth = 0
  let expectName = true
  for (let i = start + "public enum RuleKey {".length; i < source.length; i++) {
    const ch = source[i]
    if (ch === "(" || ch === "{") depth++
    else if (ch === ")" || ch === "}") depth--
    else if (depth === 0 && ch === ",") expectName = true
    else if (depth === 0 && ch === ";") return keys
    else if (depth === 0 && expectName && /[A-Z]/.test(ch)) {
      const name = /^[A-Z][A-Z0-9_]*/.exec(source.slice(i))![0]
      keys.push(name)
      i += name.length - 1
      expectName = false
    }
    if (depth < 0) break
  }
  throw new Error("the RuleKey enum's constants never end with ';'")
}

// Builds the three files, validates them in a temp dir, then writes all three or none.
export function syncSourceData(opts: SyncOptions): Map<string, string> {
  const mcpSha = resolveSha(opts.mcpDir, opts.mcpRef)
  const backendSha = resolveSha(opts.backendDir, opts.backendRef)
  const tools = filterManifest(JSON.parse(readAtRef(opts.mcpDir, mcpSha, "tool-manifest.json")))
  const enums = parseEnums(readAtRef(opts.mcpDir, mcpSha, "src/utils/enums.ts"))
  const ruleKeys = parseRuleKeys(readAtRef(opts.backendDir, backendSha, findRuleKeyFile(opts.backendDir, backendSha)))
  const files = new Map<string, string>([
    [DATA_FILES.tools, json({ $comment: COMMENT, source: { commit: mcpSha }, tools })],
    [DATA_FILES.enums, json({ $comment: COMMENT, source: { commit: mcpSha }, enums })],
    [DATA_FILES.rules, json({ $comment: COMMENT, source: { commit: backendSha }, ruleKeys })],
  ])
  const staging = mkdtempSync(join(tmpdir(), "determyn-sync-"))
  try {
    for (const [name, text] of files) writeFileSync(join(staging, name), text)
    loadSourceData(staging, opts.allowlist ?? PROFILE_TOOLS)
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
  mkdirSync(opts.out, { recursive: true })
  for (const [name, text] of files) writeFileSync(join(opts.out, name), text)
  return files
}

function main() {
  const { values } = parseArgs({
    options: {
      "mcp-dir": { type: "string" },
      "mcp-ref": { type: "string", default: "origin/main" },
      "backend-dir": { type: "string" },
      "backend-ref": { type: "string", default: "origin/main" },
      out: { type: "string", default: "data" },
    },
  })
  if (!values["mcp-dir"] || !values["backend-dir"]) {
    console.error("usage: npm run sync:data -- --mcp-dir <path> [--mcp-ref origin/main] --backend-dir <path> [--backend-ref origin/main] [--out data]")
    process.exit(2)
  }
  const opts: SyncOptions = {
    mcpDir: resolve(values["mcp-dir"]),
    mcpRef: values["mcp-ref"]!,
    backendDir: resolve(values["backend-dir"]),
    backendRef: values["backend-ref"]!,
    out: resolve(values.out!),
  }
  const files = syncSourceData(opts)
  const tools = JSON.parse(files.get(DATA_FILES.tools)!)
  const rules = JSON.parse(files.get(DATA_FILES.rules)!)
  const enums = JSON.parse(files.get(DATA_FILES.enums)!)
  console.log(`${tools.tools.length} tools, ${Object.keys(enums.enums).length} enums, ${rules.ruleKeys.length} rule keys`)
  console.log(`MCP ${tools.source.commit}  backend ${rules.source.commit}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main()
  } catch (e) {
    console.error(`sync:data: ${(e as Error).message}`)
    process.exit(1)
  }
}

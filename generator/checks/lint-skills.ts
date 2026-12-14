import { execFileSync } from "node:child_process"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import { isWriteTool } from "../data.ts"
import { OWNED, type FileMap } from "../files.ts"
import type { Issue } from "../issues.ts"
import type { Model } from "../model.ts"
import { FrontmatterError, parseSkillFile, SPEC_KEYS } from "../skills/frontmatter.ts"
import { skillName, type NameStyle } from "../skills/names.ts"
import { checkGeminiAgent } from "./gemini-agent.ts"

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const HOST_PREFIXES = ["mcp__", "mcp_determyn", "determyn_determyn", "call_mcp_tool", "plugin-determyn-", "plugin:determyn", "`determyn:"]
const INSTALL = /\bnpm i\b|\bnpm install\b|\bnpx |\bpip install\b|\bbrew install\b|\bcurl\b[^\n]*\|\s*(ba)?sh\b/
const HIDDEN = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]|<IMPORTANT>|<SYSTEM>/
const ERROR_CODES = new Set(["insufficient_scope", "not_available"])
const TRIGGER = /(^|[\s(:])'[^'\n]+'(?=[\s,.;:)!?]|$)/
const SHARED_COPIES = /^(skills\/|plugins\/(codex|copilot|cursor|gemini-agent)\/)/
const PREFIXED_COPIES = /^(skills\/|plugins\/gemini-agent\/)/
const SKILL_FILE = /^(?<dir>(?:skills|plugins\/[^/]+\/[^/]+\/skills)\/(?<folder>[^/]+))\/SKILL\.md$/

export function lintSkills(model: Model, files: FileMap, onDisk?: { root: string }): Issue[] {
  const issues: Issue[] = []
  const add = (path: string, rule: string, message: string) => issues.push({ path, rule, message })
  const tools = new Map(model.data.tools.map((t) => [t.name, t]))
  const enumValues = new Set(Object.values(model.data.enums).flat())
  const bares = model.config.skills.map((s) => s.name)

  for (const [path, content] of files) {
    const m = SKILL_FILE.exec(path)
    if (!m || typeof content !== "string") continue
    const { dir, folder } = m.groups!
    const style: NameStyle = PREFIXED_COPIES.test(path) ? "prefixed" : "bare"
    let parsed
    try {
      parsed = parseSkillFile(content, path)
    } catch (e) {
      add(path, "frontmatter", e instanceof FrontmatterError ? e.message : String(e))
      continue
    }
    const { frontmatter: fm, body } = parsed
    if (fm.name !== folder) add(path, "name-folder", `name ${fm.name} differs from its folder ${folder}`)
    if (!KEBAB.test(fm.name) || fm.name.length > 64 || `determyn:${fm.name}`.length > 64)
      add(path, "name-format", `name ${fm.name} must be kebab-case and fit in 64 characters with its plugin prefix`)
    const d = fm.description
    if (!d || d.length > 1024 || d.includes("\n") || /["\\]/.test(d))
      add(path, "description-length", "description must be one line of 1–1024 characters without \" or \\")
    if (!TRIGGER.test(d)) add(path, "description-triggers", "description has no single-quoted trigger phrase")
    if (!d.includes("Don't use")) add(path, "description-boundary", 'description has no "Don\'t use" boundary')
    const words = body.split(/\s+/).filter(Boolean).length
    if (body.split("\n").length >= 500 || words >= 3000)
      add(path, "body-size", `body has ${body.split("\n").length} lines and ${words} words (under 500 and 3,000)`)
    if (Buffer.byteLength(content, "utf8") >= 24_000) add(path, "body-bytes", "SKILL.md must stay under 24,000 bytes")
    for (const prefix of HOST_PREFIXES)
      if (content.includes(prefix)) add(path, "host-prefix", `names a host-specific tool prefix ${prefix}`)
    if (SHARED_COPIES.test(path))
      for (const key of Object.keys(fm))
        if (!(SPEC_KEYS as readonly string[]).includes(key)) add(path, "shared-keys", `${key} isn't an Agent Skills key`)
    const ticked = [...body.matchAll(/`([^`\n]+)`/g)].map((x) => x[1])
    for (const token of ticked) {
      for (const bare of bares) {
        const right = skillName(bare, style)
        const wrong = skillName(bare, style === "bare" ? "prefixed" : "bare")
        if (token === wrong && token !== right) add(path, "skill-refs", `\`${token}\` should read \`${right}\` in this copy`)
      }
      if (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(token) && !tools.has(token) && !enumValues.has(token) && !ERROR_CODES.has(token))
        add(path, "unknown-tool", `\`${token}\` is not a tool in data/tool-manifest.json`)
    }
    const writes = ticked.filter((t) => tools.has(t) && isWriteTool(tools.get(t)!))
    if (writes.length && !/^## Writes$/m.test(body))
      add(path, "write-section", `names write tools (${[...new Set(writes)].join(", ")}) but has no "## Writes" section`)
    const skillFiles = [...files].filter(([p]) => p.startsWith(`${dir}/`))
    for (const [p, text] of skillFiles) {
      if (typeof text !== "string") continue
      if (INSTALL.test(text)) add(p, "install-command", "contains an install command")
      if (HIDDEN.test(text)) add(p, "hidden-text", "contains hidden or instruction-tag text")
    }
    for (const ref of content.matchAll(/references\/([A-Za-z0-9._-]+)/g))
      if (!files.has(`${dir}/references/${ref[1]}`)) add(path, "reference-links", `references/${ref[1]} doesn't exist in this skill`)
  }

  for (const issue of checkGeminiAgent(model, files)) issues.push(issue)
  if (onDisk) issues.push(...diskIssues(onDisk.root))
  return dedupe(issues)
}

const ALLOWED_SKILL = [/^src\/skills\/[^/]+\/SKILL\.md$/, /^skills\/[^/]+\/SKILL\.md$/, /^plugins\/[^/]+\/determyn\/skills\/[^/]+\/SKILL\.md$/]

function diskIssues(root: string): Issue[] {
  const issues: Issue[] = []
  const listed = execFileSync("git", ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
  for (const path of listed)
    if (/(^|\/)SKILL\.md$/.test(path) && !ALLOWED_SKILL.some((re) => re.test(path)))
      issues.push({ path, rule: "stray-skill", message: "a SKILL.md outside src/skills/, skills/ and the packages' skills/" })
  const walk = (dir: string) => {
    let entries
    try {
      entries = readdirSync(join(root, dir), { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const path = `${dir}${e.name}`
      if (e.isSymbolicLink()) issues.push({ path, rule: "symlink", message: "symlinks don't survive every host's install" })
      else if (e.isDirectory()) walk(`${path}/`)
    }
  }
  for (const dir of [...OWNED.dirs, "src/"]) walk(dir)
  return issues
}

function dedupe(issues: Issue[]): Issue[] {
  const seen = new Set<string>()
  return issues.filter((i) => {
    const key = `${i.path}\u0000${i.rule}\u0000${i.message}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

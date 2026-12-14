import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { loadConfig } from "./config.ts"
import type { PluginConfig, SkillConfig } from "./config-types.ts"
import { loadSourceData, type SourceData } from "./data.ts"
import { parseSkillFile, type Frontmatter } from "./skills/frontmatter.ts"

export interface SourceSkill {
  name: string
  frontmatter: Frontmatter
  body: string
  files: Map<string, string> // other files under src/skills/<name>/, by relative path
  config: SkillConfig
}
export interface ModelInput {
  config: PluginConfig
  data: SourceData
  skills: SourceSkill[]
  partials: Map<string, string>
  context: Map<string, string>
  assets: Map<string, Uint8Array>
  license: string
  changelog: string // CHANGELOG.md, copied into packages that need one
}
export interface Model extends ModelInput {
  mcpUrl: string
  marketplaceName: string
  version: string
  dev: boolean
  notices: string[]
}

export const PROD_MCP_HOST = "mcp.determyn.com"

export function devUrlProblem(url: string | undefined): string | null {
  if (!url) return "DETERMYN_DEV_MCP_URL is not set"
  if (!URL.canParse(url)) return `DETERMYN_DEV_MCP_URL is not a URL: ${url}`
  const parsed = new URL(url)
  if (parsed.protocol !== "https:") return "DETERMYN_DEV_MCP_URL must be https"
  if (parsed.hostname === PROD_MCP_HOST) return "DETERMYN_DEV_MCP_URL must not be the prod MCP host"
  return null
}

export function buildModel(input: ModelInput, opts: { devMcpUrl?: string } = {}): Model {
  const configured = input.config.skills
  for (const skill of configured)
    if (!input.skills.some((s) => s.name === skill.name))
      throw new Error(`skill ${skill.name} is configured but has no src/skills/${skill.name}/SKILL.md`)
  for (const skill of input.skills) {
    if (!configured.some((c) => c.name === skill.name))
      throw new Error(`src/skills/${skill.name} is not configured in src/plugin.config.ts`)
    if (skill.frontmatter.name !== skill.name)
      throw new Error(`src/skills/${skill.name}/SKILL.md names itself ${skill.frontmatter.name}`)
  }
  const skills = configured.map((config) => ({ ...input.skills.find((s) => s.name === config.name)!, config }))
  const dev = opts.devMcpUrl !== undefined
  if (dev) {
    const problem = devUrlProblem(opts.devMcpUrl)
    if (problem) throw new Error(problem)
  }
  return {
    ...input,
    skills,
    mcpUrl: dev ? opts.devMcpUrl! : input.config.mcp.url,
    marketplaceName: dev ? `${input.config.marketplace.name}-dev` : input.config.marketplace.name,
    version: dev ? `${input.config.version}-dev` : input.config.version,
    dev,
    notices: [],
  }
}

// Source text is read as LF without a BOM, whatever the checkout did.
export const readSourceText = (path: string) => readFileSync(path, "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
const list = (dir: string) => {
  try {
    return readdirSync(dir).sort()
  } catch {
    return []
  }
}

function filesUnder(dir: string, prefix = ""): Map<string, string> {
  const out = new Map<string, string>()
  for (const name of list(join(dir, prefix))) {
    const rel = prefix ? `${prefix}/${name}` : name
    if (statSync(join(dir, rel)).isDirectory()) for (const [k, v] of filesUnder(dir, rel)) out.set(k, v)
    else if (rel !== "SKILL.md") out.set(rel, readSourceText(join(dir, rel)))
  }
  return out
}

export async function loadModelInput(root: string): Promise<ModelInput> {
  const config = await loadConfig(root)
  const skillsDir = join(root, "src", "skills")
  const skills = list(skillsDir)
    .filter((name) => statSync(join(skillsDir, name)).isDirectory())
    .map((name) => {
      const path = `src/skills/${name}/SKILL.md`
      const { frontmatter, body } = parseSkillFile(readSourceText(join(root, path)), path, { source: true })
      const skillConfig = config.skills.find((s) => s.name === name)!
      return { name, frontmatter, body, files: filesUnder(join(skillsDir, name)), config: skillConfig }
    })
  const markdown = (dir: string) =>
    new Map(list(join(root, dir)).filter((n) => n.endsWith(".md")).map((n) => [n.slice(0, -3), readSourceText(join(root, dir, n))]))
  return {
    config,
    data: loadSourceData(join(root, "data")),
    skills,
    partials: markdown("src/partials"),
    context: markdown("src/context"),
    assets: new Map(list(join(root, "src/assets")).map((n) => [n, new Uint8Array(readFileSync(join(root, "src/assets", n)))])),
    license: readSourceText(join(root, "LICENSE")),
    changelog: readSourceText(join(root, "CHANGELOG.md")),
  }
}

export async function loadModel(root: string, opts: { devMcpUrl?: string } = {}): Promise<Model> {
  return buildModel(await loadModelInput(root), opts)
}

export function notice(model: Model, message: string) {
  if (!model.notices.includes(message)) model.notices.push(message)
}

export function templateVars(model: Model): Record<string, string> {
  const { owner, name } = model.config.repository
  return {
    mcpUrl: model.mcpUrl,
    displayName: model.config.displayName,
    version: model.version,
    repoUrl: `https://github.com/${owner}/${name}`,
    supportUrl: model.config.links.support,
    securityEmail: model.config.links.securityEmail,
  }
}

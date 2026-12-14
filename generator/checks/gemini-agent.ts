import type { FileMap } from "../files.ts"
import { GEMINI_AGENT_DIR } from "../hosts/gemini-agent.ts"
import type { Issue } from "../issues.ts"
import type { Model } from "../model.ts"

const GOOGLE_PRODUCTS = ["bigquery", "gemini", "vertex-ai", "looker", "gdrive"]
const REQUIRED = ["name", "displayName", "version", "description", "author", "skills"]

// The offline rules of the Gemini partner plugin checker that this layout can meet.
export function checkGeminiAgent(model: Model, files: FileMap): Issue[] {
  const dir = `${GEMINI_AGENT_DIR}/${model.config.name}`
  const path = `${dir}/.gemini-plugin/plugin.json`
  const issues: Issue[] = []
  const issue = (message: string, at = path) => issues.push({ path: at, rule: "gemini-agent", message })
  const text = files.get(path)
  if (typeof text !== "string") {
    issue("the package has no .gemini-plugin/plugin.json")
    return issues
  }
  const manifest = JSON.parse(text)
  for (const key of REQUIRED) if (manifest[key] === undefined || manifest[key] === "") issue(`${key} is required`)
  if (typeof manifest.name === "string" && !manifest.name.startsWith("determyn"))
    issue(`name "${manifest.name}" must start with determyn`)
  const listed: string[] = Array.isArray(manifest.skills) ? manifest.skills : []
  const listedNames = listed.map((s) => /^\.\/skills\/([^/]+)\/SKILL\.md$/.exec(s)?.[1] ?? s)
  for (const name of listedNames) {
    if (!name.startsWith("determyn")) issue(`skill ${name} must start with determyn`)
    const product = GOOGLE_PRODUCTS.find((p) => name.includes(p))
    if (product) issue(`skill ${name} is named after a Google product (${product})`)
  }
  const folders = [...files.keys()]
    .map((p) => new RegExp(`^${dir}/skills/([^/]+)/SKILL\.md$`).exec(p)?.[1])
    .filter((n): n is string => !!n)
  if ([...listedNames].sort().join() !== [...folders].sort().join())
    issue(`the skills list (${listedNames.join(", ")}) doesn't match the skills/ folders (${folders.join(", ")})`)
  const version = String(manifest.version ?? "")
  if (!/^\d+\.\d+\.\d+$/.test(version)) issue(`version "${version}" is not MAJOR.MINOR.PATCH`)
  for (const file of ["README.md", "CHANGELOG.md", "LICENSE"])
    if (!files.has(`${dir}/${file}`)) issue(`${file} is missing`, `${dir}/${file}`)
  const changelog = files.get(`${dir}/CHANGELOG.md`)
  if (typeof changelog === "string" && !changelog.split("\n").includes(`## ${version}`))
    issue(`CHANGELOG.md has no "## ${version}" section`, `${dir}/CHANGELOG.md`)
  const mcp = files.get(`${dir}/mcp_config.json`)
  const urls: string[] = typeof mcp === "string"
    ? Object.values(JSON.parse(mcp).mcpServers ?? {}).map((s: any) => s.serverUrl ?? s.url)
    : []
  for (const url of urls) {
    const host = URL.canParse(url) ? new URL(url) : undefined
    if (!host || host.protocol !== "https:" || !(host.hostname === "determyn.com" || host.hostname.endsWith(".determyn.com")))
      issue(`MCP URL ${url} must be https on determyn.com or under it`, `${dir}/mcp_config.json`)
  }
  return issues
}

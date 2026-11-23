import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { icon, repoUrl } from "./claude.ts"
import { renderPackageReadme } from "./package-readme.ts"

export const ANTIGRAVITY_SCHEMA = "https://antigravity.google/schemas/v1/plugin.json"

// Antigravity reads only mcp_config.json (serverUrl); an inline or mcp.json server is never loaded.
export function mcpConfig(model: Model): string {
  return json({ mcpServers: { [model.config.mcp.serverName]: { serverUrl: model.mcpUrl } } })
}

export function generateAntigravity(model: Model): FileMap {
  const c = model.config
  const dir = `plugins/antigravity/${c.name}`
  const files: FileMap = new Map()
  files.set(
    `${dir}/.antigravity-plugin/plugin.json`,
    json({
      $schema: ANTIGRAVITY_SCHEMA,
      name: c.name,
      displayName: c.displayName,
      description: c.antigravityDescription,
      version: model.version,
      logo: "assets/logo.png",
      suggestedPrompts: c.suggestedPrompts,
      author: c.author,
      homepage: c.homepage,
      repository: repoUrl(model),
      license: c.license,
      keywords: c.keywords,
    }),
  )
  files.set(`${dir}/mcp_config.json`, mcpConfig(model))
  const skills = renderSkills(
    model,
    { nameStyle: "bare", extraFrontmatter: (s) => (s.explicitOnly ? { "disable-model-invocation": true } : {}) },
    `${dir}/skills`,
  )
  for (const [path, content] of skills) files.set(path, content)
  files.set(`${dir}/assets/logo.png`, icon(model))
  files.set(`${dir}/README.md`, renderPackageReadme(model, "antigravity"))
  files.set(`${dir}/LICENSE`, model.license)
  return files
}

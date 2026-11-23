import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { renderPackageReadme } from "./package-readme.ts"

export const CLAUDE_ROOT = "plugins/claude"

export function repoUrl(model: Model): string {
  return `https://github.com/${model.config.repository.owner}/${model.config.repository.name}`
}

export function icon(model: Model): Uint8Array {
  const bytes = model.assets.get("icon.png")
  if (!bytes) throw new Error("src/assets/icon.png is missing")
  return bytes
}

export function generateClaude(model: Model): FileMap {
  const c = model.config
  const dir = `${CLAUDE_ROOT}/${c.name}`
  const files: FileMap = new Map()
  files.set(
    `${dir}/.claude-plugin/plugin.json`,
    json({
      name: c.name,
      displayName: c.displayName,
      version: model.version,
      description: c.description,
      author: c.author,
      homepage: c.homepage,
      repository: repoUrl(model),
      license: c.license,
      keywords: c.keywords,
      icon: "./assets/icon.png",
      documentationUrl: c.links.documentation,
      supportUrl: c.links.support,
      privacyPolicyUrl: c.links.privacyPolicy,
      termsOfServiceUrl: c.links.termsOfService,
    }),
  )
  files.set(`${dir}/.mcp.json`, json({ mcpServers: { [c.mcp.serverName]: { type: "http", url: model.mcpUrl } } }))
  const skills = renderSkills(
    model,
    { nameStyle: "bare", extraFrontmatter: (s) => (s.explicitOnly ? { "disable-model-invocation": true } : {}) },
    `${dir}/skills`,
  )
  for (const [path, content] of skills) files.set(path, content)
  files.set(`${dir}/assets/icon.png`, icon(model))
  files.set(`${dir}/README.md`, renderPackageReadme(model, "claude"))
  files.set(`${dir}/LICENSE`, model.license)
  // A bare source under pluginRoot: npx skills reads "./" sources and would list the bare-named copies too.
  files.set(
    ".claude-plugin/marketplace.json",
    json({
      name: model.marketplaceName,
      owner: { name: c.author.name, email: c.author.email },
      metadata: { description: c.marketplace.description, pluginRoot: `./${CLAUDE_ROOT}` },
      plugins: [
        {
          name: c.name,
          source: c.name,
          description: c.description,
          version: model.version,
          category: c.marketplace.claudeCategory,
        },
      ],
    }),
  )
  return files
}

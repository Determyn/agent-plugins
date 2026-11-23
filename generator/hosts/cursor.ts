import { json, type FileMap } from "../files.ts"
import { templateVars, type Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { renderTemplate } from "../skills/template.ts"
import { icon, repoUrl } from "./claude.ts"
import { renderPackageReadme } from "./package-readme.ts"

// Renders a src/context/ template with the partials and vars, no tools or skills.
export function renderContext(model: Model, name: string, vars: Record<string, string> = {}): string {
  const template = model.context.get(name)
  if (template === undefined) throw new Error(`src/context/${name}.md is missing`)
  const ctx = {
    tools: new Set(model.data.tools.map((t) => t.name)),
    skill: (b: string) => b,
    partials: model.partials,
    vars: { ...templateVars(model), ...vars },
  }
  return renderTemplate(template, ctx, `src/context/${name}.md`)
}

export function generateCursor(model: Model): FileMap {
  const c = model.config
  const dir = `plugins/cursor/${c.name}`
  const files: FileMap = new Map()
  // Cursor's schema has no $schema and no author.url.
  files.set(
    `${dir}/.cursor-plugin/plugin.json`,
    json({
      name: c.name,
      displayName: c.displayName,
      description: c.description,
      version: model.version,
      author: { name: c.author.name, email: c.author.email },
      homepage: c.homepage,
      repository: repoUrl(model),
      license: c.license,
      keywords: c.keywords,
      logo: "assets/icon.png",
    }),
  )
  // One file, one server: Cursor also merges a .mcp.json.
  files.set(`${dir}/mcp.json`, json({ mcpServers: { [c.mcp.serverName]: { url: model.mcpUrl } } }))
  for (const [path, content] of renderSkills(model, { nameStyle: "bare" }, `${dir}/skills`)) files.set(path, content)
  files.set(`${dir}/rules/determyn.mdc`, renderContext(model, "cursor-rule"))
  files.set(`${dir}/assets/icon.png`, icon(model))
  files.set(`${dir}/README.md`, renderPackageReadme(model, "cursor"))
  files.set(`${dir}/LICENSE`, model.license)
  files.set(
    ".cursor-plugin/marketplace.json",
    json({
      name: model.marketplaceName,
      owner: { name: c.author.name, email: c.author.email },
      metadata: { description: c.marketplace.description, version: model.version },
      plugins: [{ name: c.name, source: `./${dir}`, description: c.description }],
    }),
  )
  return files
}

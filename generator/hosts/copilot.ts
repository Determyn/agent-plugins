import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { agentPluginsManifest, agentPluginsMcp } from "./codex.ts"
import { renderPackageReadme } from "./package-readme.ts"

// Copilot CLI, the Copilot app and VS Code; Kiro imports this folder by URL and needs
// version, description, author and keywords, which the Agent Plugins manifest always sets.
export function generateCopilot(model: Model): FileMap {
  const c = model.config
  const dir = `plugins/copilot/${c.name}`
  const files: FileMap = new Map()
  files.set(`${dir}/plugin.json`, json(agentPluginsManifest(model)))
  files.set(`${dir}/mcp.json`, agentPluginsMcp(model))
  for (const [path, content] of renderSkills(model, { nameStyle: "bare" }, `${dir}/skills`)) files.set(path, content)
  files.set(`${dir}/README.md`, renderPackageReadme(model, "copilot"))
  files.set(`${dir}/LICENSE`, model.license)
  files.set(
    ".github/plugin/marketplace.json",
    json({
      name: model.marketplaceName,
      owner: { name: c.author.name, email: c.author.email },
      metadata: { description: c.marketplace.description, version: model.version },
      plugins: [{ name: c.name, source: `./${dir}`, description: c.description, version: model.version }],
    }),
  )
  return files
}

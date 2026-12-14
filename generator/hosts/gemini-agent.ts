import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { skillName } from "../skills/names.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { ANTIGRAVITY_SCHEMA, mcpConfig } from "./antigravity.ts"
import { icon, repoUrl } from "./claude.ts"
import { renderPackageReadme } from "./package-readme.ts"

export const GEMINI_AGENT_DIR = "plugins/gemini-agent"

// Google's Gemini Agent (enterprise) package: every name determyn-prefixed, an explicit skills list.
export function generateGeminiAgent(model: Model): FileMap {
  const c = model.config
  const dir = `${GEMINI_AGENT_DIR}/${c.name}`
  const files: FileMap = new Map()
  const names = c.skills.map((s) => skillName(s.name, "prefixed"))
  files.set(
    `${dir}/.gemini-plugin/plugin.json`,
    json({
      $schema: ANTIGRAVITY_SCHEMA,
      name: c.name,
      displayName: c.displayName,
      description: c.description,
      version: model.version,
      logo: "assets/logo.png",
      suggestedPrompts: c.suggestedPrompts,
      author: c.author,
      homepage: c.homepage,
      repository: repoUrl(model),
      license: c.license,
      keywords: c.keywords,
      skills: names.map((n) => `./skills/${n}/SKILL.md`).sort(),
    }),
  )
  // The vendors' "mcpServers": "./.mcp.json" pointer loads zero servers in agy.
  files.set(`${dir}/mcp_config.json`, mcpConfig(model))
  for (const [path, content] of renderSkills(model, { nameStyle: "prefixed" }, `${dir}/skills`)) files.set(path, content)
  files.set(`${dir}/assets/logo.png`, icon(model))
  files.set(`${dir}/README.md`, renderPackageReadme(model, "gemini-agent"))
  files.set(`${dir}/CHANGELOG.md`, model.changelog)
  files.set(`${dir}/LICENSE`, model.license)
  return files
}

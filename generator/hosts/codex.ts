import type { SkillConfig } from "../config-types.ts"
import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"
import { icon, repoUrl } from "./claude.ts"
import { renderPackageReadme } from "./package-readme.ts"

export const AGENT_PLUGINS_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"
export const AGENT_PLUGINS_MCP_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json"

// The portable Agent Plugins manifest, shared by Codex and Copilot.
export function agentPluginsManifest(model: Model): Record<string, unknown> {
  const c = model.config
  return {
    $schema: AGENT_PLUGINS_SCHEMA,
    name: c.name,
    version: model.version,
    description: c.description,
    author: c.author,
    homepage: c.homepage,
    repository: repoUrl(model),
    license: c.license,
    keywords: c.keywords,
  }
}

// No auth block or extra keys: Codex and Copilot skip a server entry that has them.
export function agentPluginsMcp(model: Model): string {
  return json({
    $schema: AGENT_PLUGINS_MCP_SCHEMA,
    mcpServers: { [model.config.mcp.serverName]: { type: "streamable-http", url: model.mcpUrl } },
  })
}

export function openaiYaml(skill: SkillConfig): string {
  const lines = [
    "interface:",
    `  display_name: ${JSON.stringify(skill.displayName)}`,
    `  short_description: ${JSON.stringify(skill.shortDescription)}`,
  ]
  if (skill.explicitOnly) lines.push("policy:", "  allow_implicit_invocation: false")
  return lines.join("\n") + "\n"
}

export function generateCodex(model: Model): FileMap {
  const c = model.config
  const dir = `plugins/codex/${c.name}`
  const files: FileMap = new Map()
  const openai: Record<string, unknown> = {
    interface: {
      displayName: c.displayName,
      shortDescription: c.openai.shortDescription,
      longDescription: c.openai.longDescription,
      developerName: c.openai.developerName,
      category: c.openai.category,
      capabilities: c.openai.capabilities,
      websiteURL: c.links.website,
      supportURL: c.links.support,
      privacyPolicyURL: c.links.privacyPolicy,
      termsOfServiceURL: c.links.termsOfService,
      defaultPrompt: c.openai.defaultPrompts,
      brandColor: c.brand.color,
      composerIcon: "./assets/icon.png",
      logo: "./assets/icon.png",
    },
  }
  if (c.openai.onboardingSkill) openai.onboardingSkill = `./skills/${c.openai.onboardingSkill}/SKILL.md`
  files.set(`${dir}/plugin.json`, json({ ...agentPluginsManifest(model), extensions: { "com.openai": openai } }))
  files.set(`${dir}/mcp.json`, agentPluginsMcp(model))
  for (const [path, content] of renderSkills(model, { nameStyle: "bare" }, `${dir}/skills`)) files.set(path, content)
  for (const skill of c.skills) files.set(`${dir}/skills/${skill.name}/agents/openai.yaml`, openaiYaml(skill))
  files.set(`${dir}/assets/icon.png`, icon(model))
  files.set(`${dir}/README.md`, renderPackageReadme(model, "codex"))
  files.set(`${dir}/LICENSE`, model.license)
  // ON_USE: while prod /mcp answers 503 (flag off), a sign-in at install would fail.
  files.set(
    ".agents/plugins/marketplace.json",
    json({
      name: model.marketplaceName,
      interface: { displayName: c.marketplace.displayName },
      plugins: [
        {
          name: c.name,
          source: { source: "local", path: `./${dir}` },
          policy: { installation: "AVAILABLE", authentication: "ON_USE" },
          category: c.openai.category,
        },
      ],
    }),
  )
  return files
}

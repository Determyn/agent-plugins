export const ISSUED_SCOPES = [
  "crm.read",
  "crm.write",
  "email.read",
  "email.draft",
  "admin.read",
] as const
export type Scope = (typeof ISSUED_SCOPES)[number]
export type WriteKind = "none" | "confirmed" | "draft"
export const REFERENCE_IDS = ["rules", "tools", "data-model", "stages", "today-rules"] as const
export type ReferenceId = (typeof REFERENCE_IDS)[number]

export interface SkillConfig {
  name: string // bare kebab-case; equals src/skills/<name>
  displayName: string // ≤ 64: agents/openai.yaml interface.display_name
  shortDescription: string // ≤ 64: openai.yaml short_description, Gemini command description, README table
  explicitOnly: boolean // never model-invoked (onboarding)
  writes: WriteKind
  references: ReferenceId[] // generated references copied into this skill's references/
  geminiCommand: boolean // emit commands/determyn/<name>.toml
}

export interface PluginConfig {
  name: "determyn"
  displayName: "Determyn"
  version: string // semver, the one version every package carries
  preview: boolean // README preview banner
  description: string // 1–1024: every manifest's description
  antigravityDescription: string // 120–160 (Antigravity Marketplace search)
  registryDescription: string // 1–100 (server.json)
  openai: {
    shortDescription: string // ≤ 30
    longDescription: string // ≤ 4000
    developerName: string // ≤ 80
    category: "Business & Operations"
    capabilities: string[] // ≤ 20 × 120
    defaultPrompts: string[] // ≤ 3, each ≤ 128, unique
    onboardingSkill?: string // a configured explicitOnly skill
  }
  suggestedPrompts: string[] // ≤ 3 (Antigravity, Gemini Agent)
  author: { name: string; email: string; url: string }
  homepage: string
  repository: { owner: "Determyn"; name: "agent-plugins"; branch: "main" }
  license: "Apache-2.0"
  keywords: string[] // ^[a-z0-9]+(-[a-z0-9]+)*$ (awesome-copilot, Antigravity)
  links: {
    website: string
    documentation: string
    support: string
    privacyPolicy: string
    termsOfService: string
    securityEmail: string
  }
  mcp: {
    serverName: "determyn"
    url: "https://mcp.determyn.com/mcp"
    registryName: "com.determyn/crm"
  }
  brand: { color: string; icon: "src/assets/icon.png" } // color #RRGGBB, ≥ 2:1 against white
  marketplace: {
    name: "determyn"
    displayName: "Determyn"
    description: string
    claudeCategory: "sales"
  }
  skills: SkillConfig[]
}

export function defineConfig(config: PluginConfig): PluginConfig {
  return config
}

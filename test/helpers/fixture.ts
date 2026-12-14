import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import config from "../../src/plugin.config.ts"
import type { PluginConfig, SkillConfig } from "../../generator/config-types.ts"
import { loadSourceData, type ProfileTool, type SourceData } from "../../generator/data.ts"
import type { FileMap } from "../../generator/files.ts"
import { generateAll } from "../../generator/generate.ts"
import { buildModel, loadModelInput, readSourceText, type ModelInput, type SourceSkill } from "../../generator/model.ts"
import { parseSkillFile } from "../../generator/skills/frontmatter.ts"

// Fixture skills are TS strings, never committed SKILL.md files: npx skills would offer a stray one.
const FIXTURE_SKILLS: { config: SkillConfig; text: string }[] = [
  {
    config: {
      name: "determyn",
      displayName: "Determyn",
      shortDescription: "Connection, routing and the write rules",
      explicitOnly: false,
      writes: "none",
      references: [],
      geminiCommand: false,
    },
    text: `---
name: determyn
description: "Front door for Determyn. Use for 'in Determyn' or 'is Determyn connected'. Don't use to send email."
license: Apache-2.0
---

# Determyn

Call \`get_current_user\` once. To log a call, use [[skill:note-taker]]; to start, use [[skill:onboarding]].
`,
  },
  {
    config: {
      name: "onboarding",
      displayName: "Set up Determyn",
      shortDescription: "Set up Determyn for you",
      explicitOnly: true,
      writes: "none",
      references: [],
      geminiCommand: true,
    },
    text: `---
name: onboarding
description: "Sets up Determyn when asked: 'set up Determyn'. Don't use on your own."
license: Apache-2.0
---

# Set up Determyn

Call \`get_current_user\`, then \`list_teams\`. Then try [[skill:note-taker]].
`,
  },
  {
    config: {
      name: "note-taker",
      displayName: "Note taker",
      shortDescription: "Log a note, confirmed first",
      explicitOnly: false,
      writes: "confirmed",
      references: [],
      geminiCommand: true,
    },
    text: `---
name: note-taker
description: "Logs a note<!-- if-tool: update_opportunity --> and updates the deal<!-- end-if-tool -->. Use for 'log my call'. Don't use to read notes."
license: Apache-2.0
---

# Note taker

## Writes

1. Show a preview and wait for a yes.
2. Write with \`create_activity\`.

<!-- if-tool: update_opportunity -->
3. Update the deal with \`update_opportunity\`.
<!-- end-if-tool -->

Set up first with [[skill:onboarding]].
`,
  },
]

const readDir = (dir: string, binary = false) => {
  const out = new Map<string, any>()
  let names: string[] = []
  try {
    names = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of names.sort()) {
    const path = join(dir, name)
    out.set(binary ? name : name.replace(/\.md$/, ""), binary ? new Uint8Array(readFileSync(path)) : readSourceText(path))
  }
  return out
}

export const fixtureConfig: PluginConfig = {
  ...config,
  openai: { ...config.openai, onboardingSkill: "onboarding" },
  skills: FIXTURE_SKILLS.map((s) => s.config),
}

export function fixtureSkills(): SourceSkill[] {
  return FIXTURE_SKILLS.map(({ config: skillConfig, text }) => {
    const { frontmatter, body } = parseSkillFile(text, `${skillConfig.name}/SKILL.md`, { source: true })
    return { name: skillConfig.name, frontmatter, body, files: new Map(), config: skillConfig }
  })
}

// The profile as synced, plus the held-back update_* tools, so if-tool blocks run both ways.
export function fixtureData(): SourceData {
  const data = loadSourceData("test/fixtures/data")
  return { ...data, tools: [...data.tools, ...UPDATE_TOOLS] }
}

// The real config with its skills replaced by the three fixture skills; fixture data.
export function fixtureInput(overrides: Partial<ModelInput> = {}): ModelInput {
  return {
    config: fixtureConfig,
    data: fixtureData(),
    skills: fixtureSkills(),
    partials: readDir("src/partials"),
    context: readDir("src/context"),
    assets: readDir("src/assets", true),
    license: readSourceText("LICENSE"),
    changelog: readSourceText("CHANGELOG.md"),
    ...overrides,
  }
}

export function withoutTools(data: SourceData, names: string[]): SourceData {
  return { ...data, tools: data.tools.filter((t) => !names.includes(t.name)) }
}

export function generatedFiles(overrides: Partial<ModelInput> = {}): FileMap {
  return generateAll(buildModel(fixtureInput(overrides)))
}

export function readJson(files: FileMap, path: string): any {
  const text = files.get(path)
  if (typeof text !== "string") throw new Error(`no text file ${path} in the generated files`)
  return JSON.parse(text)
}

export function readText(files: FileMap, path: string): string {
  const text = files.get(path)
  if (typeof text !== "string") throw new Error(`no text file ${path} in the generated files`)
  return text
}

const UPDATE_TOOLS: ProfileTool[] = ["opportunity", "account", "contact", "lead"].map((type) => ({
  name: `update_${type}`,
  title: `Update ${type[0].toUpperCase()}${type.slice(1)}`,
  requiredScope: "crm.write",
  scopesNeeded: ["crm.read", "crm.write"],
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
}))

// The repo on disk; optionally with tools removed, or with the held-back update_* tools added.
export async function realInput(
  opts: { withoutTools?: string[]; withUpdateTools?: boolean } = {},
): Promise<ModelInput> {
  const input = await loadModelInput(".")
  let tools = input.data.tools.filter((t) => !opts.withoutTools?.includes(t.name))
  if (opts.withUpdateTools) tools = [...tools, ...UPDATE_TOOLS.filter((u) => !tools.some((t) => t.name === u.name))]
  return { ...input, data: { ...input.data, tools } }
}

// Every copy of one skill's SKILL.md, bare or prefixed, in every package.
export function skillFiles(files: FileMap, bare: string): [string, string][] {
  const names = new Set([bare, bare.startsWith("determyn") ? bare : `determyn-${bare}`])
  return [...files].filter(
    ([path, text]) =>
      typeof text === "string" && path.endsWith("/SKILL.md") && names.has(path.split("/").at(-2)!),
  ) as [string, string][]
}

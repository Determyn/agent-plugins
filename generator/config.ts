import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { Ajv, type ErrorObject } from "ajv"
import type { PluginConfig } from "./config-types.ts"

export class ConfigError extends Error {
  issues: string[]
  constructor(issues: string[]) {
    super(`src/plugin.config.ts is invalid:\n${issues.map((i) => `  ${i}`).join("\n")}`)
    this.name = "ConfigError"
    this.issues = issues
  }
}

const schema = JSON.parse(
  readFileSync(join(import.meta.dirname, "schemas", "plugin-config.schema.json"), "utf8"),
)
const validateShape = new Ajv({ allErrors: true, strict: true }).compile(schema)

// "/openai/defaultPrompts/0" → "openai.defaultPrompts[0]"
export function dottedPath(pointer: string): string {
  return pointer
    .split("/")
    .slice(1)
    .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce(
      (path, part) => (/^\d+$/.test(part) ? `${path}[${part}]` : path ? `${path}.${part}` : part),
      "",
    )
}

export function ajvIssues(errors: ErrorObject[] | null | undefined): string[] {
  return (errors ?? []).map((e) => `${dottedPath(e.instancePath) || "(root)"}: ${e.message}`)
}

// WCAG 2 contrast ratio of a #RRGGBB colour against white.
export function contrastWithWhite(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
  return 1.05 / (luminance + 0.05)
}

export function validateConfig(config: PluginConfig): string[] {
  if (!validateShape(config)) return ajvIssues(validateShape.errors)
  const issues: string[] = []
  if (!/^\d+\.\d+\.\d+$/.test(config.version))
    issues.push(`version: "${config.version}" is not MAJOR.MINOR.PATCH`)
  const seen = new Set<string>()
  config.skills.forEach((skill, i) => {
    if (seen.has(skill.name)) issues.push(`skills[${i}].name: "${skill.name}" is used twice`)
    seen.add(skill.name)
  })
  const onboarding = config.openai.onboardingSkill
  if (onboarding !== undefined) {
    const target = config.skills.find((s) => s.name === onboarding)
    if (!target) issues.push(`openai.onboardingSkill: "${onboarding}" is not a configured skill`)
    else if (!target.explicitOnly)
      issues.push(`openai.onboardingSkill: "${onboarding}" must be explicitOnly`)
  }
  const contrast = contrastWithWhite(config.brand.color)
  if (contrast < 2)
    issues.push(`brand.color: contrast with white is ${contrast.toFixed(2)}, needs at least 2`)
  return issues
}

export async function loadConfig(root: string): Promise<PluginConfig> {
  const url = pathToFileURL(resolve(root, "src", "plugin.config.ts")).href
  const config = (await import(url)).default as PluginConfig
  const issues = validateConfig(config)
  if (issues.length) throw new ConfigError(issues)
  return config
}

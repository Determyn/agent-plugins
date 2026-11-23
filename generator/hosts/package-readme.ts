import { installMarkdown, type InstallTarget } from "../install.ts"
import { templateVars, type Model } from "../model.ts"
import { skillName, type NameStyle } from "../skills/names.ts"
import { renderTemplate } from "../skills/template.ts"

export type PackageHost = "claude" | "codex" | "cursor" | "copilot" | "antigravity" | "gemini-agent"

export const PACKAGE_TARGETS: Record<PackageHost, InstallTarget[]> = {
  claude: ["claude-code", "claude-apps"],
  codex: ["codex", "chatgpt"],
  cursor: ["cursor"],
  copilot: ["copilot-cli", "vscode", "copilot-app", "kiro"],
  antigravity: ["antigravity"],
  "gemini-agent": ["gemini-agent"],
}

// Until launch the server refuses every connection as not available.
export function previewBanner(): string {
  return '> **Preview.** Determyn for AI agents isn\'t open yet. You can install it today, but until launch, connecting answers "Determyn for AI agents isn\'t available yet." Watch this repository for the launch.'
}

export function skillsTable(model: Model, style: NameStyle): string {
  return [
    "| Skill | What it does |",
    "| --- | --- |",
    ...model.config.skills.map((s) => `| \`${skillName(s.name, style)}\` | ${s.shortDescription} |`),
  ].join("\n")
}

export function renderPackageReadme(model: Model, host: PackageHost): string {
  const template = model.context.get("package-README")
  if (template === undefined) throw new Error("src/context/package-README.md is missing")
  const vars = {
    ...templateVars(model),
    banner: model.config.preview ? `${previewBanner()}\n\n` : "",
    description: model.config.description,
    install: PACKAGE_TARGETS[host].map((t) => installMarkdown(model, t)).join("\n"),
    skills: skillsTable(model, host === "gemini-agent" ? "prefixed" : "bare"),
  }
  const ctx = { tools: new Set<string>(), skill: (b: string) => b, partials: model.partials, vars }
  return renderTemplate(template, ctx, "src/context/package-README.md")
}

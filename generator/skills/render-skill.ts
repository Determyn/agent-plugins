import type { SkillConfig } from "../config-types.ts"
import type { FileMap } from "../files.ts"
import { notice, templateVars, type Model } from "../model.ts"
import { renderReferences } from "../references.ts"
import { serializeSkillFile, type Frontmatter } from "./frontmatter.ts"
import { skillName, type NameStyle } from "./names.ts"
import { renderTemplate, type TemplateContext } from "./template.ts"

export interface SkillTarget {
  nameStyle: NameStyle
  extraFrontmatter?: (skill: SkillConfig) => Partial<Frontmatter>
}

export function templateContext(model: Model, nameStyle: NameStyle): TemplateContext {
  return {
    tools: new Set(model.data.tools.map((t) => t.name)),
    skill: (bare) => {
      if (!model.config.skills.some((s) => s.name === bare)) throw new Error(`unknown skill ${bare}`)
      return skillName(bare, nameStyle)
    },
    partials: model.partials,
    vars: templateVars(model),
    onDrop: (tools, where) => notice(model, `dropped ${tools.join(", ")} in ${where}`),
  }
}

export function compatibility(model: Model): string {
  return `Needs the Determyn MCP server (${model.mcpUrl}) and a Determyn sign-in.`
}

// baseDir/<name>/SKILL.md plus the skill's other files; errors and notices name the source file.
export function renderSkills(model: Model, target: SkillTarget, baseDir: string): FileMap {
  const files: FileMap = new Map()
  const ctx = templateContext(model, target.nameStyle)
  const references = model.skills.some((s) => s.config.references.length)
    ? renderReferences(model, ctx.skill)
    : new Map()
  for (const skill of model.skills) {
    const name = skillName(skill.name, target.nameStyle)
    const source = `src/skills/${skill.name}/SKILL.md`
    const frontmatter: Frontmatter = {
      name,
      description: renderTemplate(skill.frontmatter.description, ctx, `${source} (description)`),
      license: "Apache-2.0",
      compatibility: compatibility(model),
      ...target.extraFrontmatter?.(skill.config),
    }
    files.set(`${baseDir}/${name}/SKILL.md`, serializeSkillFile(frontmatter, renderTemplate(skill.body, ctx, source)))
    for (const [rel, text] of skill.files)
      files.set(
        `${baseDir}/${name}/${rel}`,
        rel.endsWith(".md") ? renderTemplate(text, ctx, `src/skills/${skill.name}/${rel}`) : text,
      )
    for (const id of skill.config.references) files.set(`${baseDir}/${name}/references/${id}.md`, references.get(id)!)
  }
  return files
}

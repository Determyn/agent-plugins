export interface TemplateContext {
  tools: ReadonlySet<string>
  skill: (bare: string) => string // throws for an unknown skill
  partials: ReadonlyMap<string, string>
  vars: Readonly<Record<string, string>>
  onDrop?: (tools: string[], where: string) => void
}

export class TemplateError extends Error {
  constructor(where: string, message: string) {
    super(`${where}: ${message}`)
    this.name = "TemplateError"
  }
}

const INCLUDE = /<!-- include: ([a-z0-9-]+) -->/g
// A block on its own lines loses its marker lines; an inline block keeps its surroundings.
const LINE_BLOCK = /^<!-- if-tool:([^>]*?)-->\n([\s\S]*?)^<!-- end-if-tool -->\n/gm
const INLINE_BLOCK = /<!-- if-tool:([^>]*?)-->([\s\S]*?)<!-- end-if-tool -->/g

export function renderTemplate(text: string, ctx: TemplateContext, where: string): string {
  let out = text.replace(INCLUDE, (_, name: string) => {
    const partial = ctx.partials.get(name)
    if (partial === undefined) throw new TemplateError(where, `unknown partial "${name}"`)
    if (partial.includes("<!-- include:")) throw new TemplateError(where, `partials can't include (in "${name}")`)
    return partial.replace(/\n+$/, "")
  })
  const block = (_: string, names: string, inner: string) => {
    const tools = names.trim().split(/\s+/).filter(Boolean)
    if (tools.length === 0) throw new TemplateError(where, "an if-tool block names no tool")
    if (inner.includes("<!-- if-tool:")) throw new TemplateError(where, "if-tool blocks can't be nested")
    const missing = tools.filter((t) => !ctx.tools.has(t))
    if (missing.length === 0) return inner
    ctx.onDrop?.(missing, where)
    return ""
  }
  if (/<!-- if-tool:[^>]*-->(?:(?!<!-- end-if-tool -->)[\s\S])*<!-- if-tool:/.test(out))
    throw new TemplateError(where, "if-tool blocks can't be nested")
  out = out.replace(LINE_BLOCK, block).replace(INLINE_BLOCK, block)
  if (out.includes("<!-- if-tool:")) throw new TemplateError(where, "unclosed if-tool block")
  if (out.includes("<!-- end-if-tool -->")) throw new TemplateError(where, "end-if-tool without an if-tool")
  out = out.replace(/\[\[skill:([a-z0-9-]+)\]\]/g, (_, bare: string) => {
    let name: string
    try {
      name = ctx.skill(bare)
    } catch {
      throw new TemplateError(where, `unknown skill "${bare}"`)
    }
    return `\`${name}\``
  })
  out = out.replace(/\{\{([A-Za-z][A-Za-z0-9_]*)\}\}/g, (_, name: string) => {
    const value = ctx.vars[name]
    if (value === undefined) throw new TemplateError(where, `unknown var "${name}"`)
    return value
  })
  if (out.includes("<!--")) throw new TemplateError(where, "a comment marker is left in the output")
  return out.replace(/\n{3,}/g, "\n\n")
}

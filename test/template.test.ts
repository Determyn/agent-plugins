import { expect, test } from "vitest"
import { renderTemplate, TemplateError, type TemplateContext } from "../generator/skills/template.ts"

function ctx(over: Partial<TemplateContext> = {}): TemplateContext & { drops: [string[], string][] } {
  const drops: [string[], string][] = []
  return {
    tools: new Set(["create_activity", "get_account"]),
    skill: (bare) => {
      if (!["daily-brief", "log-activity"].includes(bare)) throw new Error(`unknown skill ${bare}`)
      return `determyn-${bare}`
    },
    partials: new Map([
      ["rules-brief", "## Rules\n\n- Writes wait for a yes.\n"],
      ["nested", "<!-- include: rules-brief -->\n"],
    ]),
    vars: { mcpUrl: "https://mcp.determyn.com/mcp" },
    onDrop: (tools, where) => drops.push([tools, where]),
    drops,
    ...over,
  }
}

test("if-tool keeps a block whose tools are all there", () => {
  const c = ctx()
  const text = "A\n\n<!-- if-tool: create_activity get_account -->\nB\n<!-- end-if-tool -->\n\nC\n"
  expect(renderTemplate(text, c, "x/SKILL.md")).toBe("A\n\nB\n\nC\n")
  expect(c.drops).toEqual([])
})

test("if-tool drops a block and reports the missing tools", () => {
  const c = ctx()
  const text = "A\n\n<!-- if-tool: update_opportunity create_activity -->\nB\n<!-- end-if-tool -->\n\nC\n"
  expect(renderTemplate(text, c, "log-activity/SKILL.md")).toBe("A\n\nC\n")
  expect(c.drops).toEqual([[["update_opportunity"], "log-activity/SKILL.md"]])
})

test("inline if-tool blocks work inside a line", () => {
  const text = "the activity, <!-- if-tool: update_opportunity -->deal changes, <!-- end-if-tool -->tasks"
  expect(renderTemplate(text, ctx(), "d")).toBe("the activity, tasks")
  expect(renderTemplate(text, ctx({ tools: new Set(["update_opportunity"]) }), "d")).toBe(
    "the activity, deal changes, tasks",
  )
})

test("[[skill:x]] renders per host", () => {
  expect(renderTemplate("Use [[skill:daily-brief]].", ctx(), "d")).toBe("Use `determyn-daily-brief`.")
  expect(renderTemplate("Use [[skill:daily-brief]].", ctx({ skill: (b) => b }), "d")).toBe("Use `daily-brief`.")
})

test("include and vars", () => {
  expect(renderTemplate("<!-- include: rules-brief -->\n\nServer {{mcpUrl}}.\n", ctx(), "d")).toBe(
    "## Rules\n\n- Writes wait for a yes.\n\nServer https://mcp.determyn.com/mcp.\n",
  )
})

test.each([
  ["<!-- include: nope -->", /unknown partial "nope"/],
  ["<!-- include: nested -->", /partials can't include/],
  ["[[skill:nope]]", /unknown skill "nope"/],
  ["{{nope}}", /unknown var "nope"/],
  ["<!-- if-tool: get_account -->open", /unclosed/],
  ["<!-- end-if-tool -->", /without an if-tool/],
  ["<!-- if-tool: a --><!-- if-tool: b -->x<!-- end-if-tool --><!-- end-if-tool -->", /nested/],
  ["<!-- if-tool: -->x<!-- end-if-tool -->", /names no tool/],
  ["<!-- a comment -->", /comment marker/],
])("errors on %j", (text, message) => {
  expect(() => renderTemplate(text, ctx(), "x/SKILL.md")).toThrow(TemplateError)
  expect(() => renderTemplate(text, ctx(), "x/SKILL.md")).toThrow(message)
})

test("no comment marker survives rendering", () => {
  const text = "<!-- include: rules-brief -->\n<!-- if-tool: nope -->\nx\n<!-- end-if-tool -->\n<!-- if-tool: get_account -->\ny\n<!-- end-if-tool -->\n"
  expect(renderTemplate(text, ctx(), "d")).not.toContain("<!--")
})

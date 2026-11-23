import { expect, test } from "vitest"
import { FrontmatterError, parseSkillFile, serializeSkillFile } from "../generator/skills/frontmatter.ts"
import { skillName } from "../generator/skills/names.ts"

const source = [
  "---",
  "name: daily-brief",
  `description: "Builds the brief. Use for 'catch me up'. Don't use for prep."`,
  "license: Apache-2.0",
  "---",
  "",
  "# Daily brief",
  "",
  "Body text.",
  "",
].join("\n")

test("parses the subset", () => {
  const { frontmatter, body } = parseSkillFile(source, "daily-brief/SKILL.md")
  expect(frontmatter).toEqual({
    name: "daily-brief",
    description: "Builds the brief. Use for 'catch me up'. Don't use for prep.",
    license: "Apache-2.0",
  })
  expect(body).toBe("\n# Daily brief\n\nBody text.\n")
})

test("round-trips the subset", () => {
  const parsed = parseSkillFile(source, "x/SKILL.md")
  expect(serializeSkillFile(parsed.frontmatter, parsed.body)).toBe(source)
})

test("serializes every key in order, with metadata and the Claude-only key", () => {
  const text = serializeSkillFile(
    {
      "disable-model-invocation": true,
      metadata: { owner: "determyn" },
      compatibility: "Needs the MCP server.",
      license: "Apache-2.0",
      description: 'Say "hi".',
      name: "onboarding",
    },
    "\nBody\n",
  )
  expect(text).toBe(
    [
      "---",
      "name: onboarding",
      'description: "Say \\"hi\\"."',
      "license: Apache-2.0",
      'compatibility: "Needs the MCP server."',
      "metadata:",
      '  owner: "determyn"',
      "disable-model-invocation: true",
      "---",
      "",
      "Body",
      "",
    ].join("\n"),
  )
  expect(parseSkillFile(text, "x").frontmatter.metadata).toEqual({ owner: "determyn" })
  expect(parseSkillFile(text, "x").frontmatter["disable-model-invocation"]).toBe(true)
})

// Each bad line sits on line 3, after "---" and "name: x".
test.each([
  "description: >-\n  folded",
  "\tlicense: x",
  "tags:\n  - a",
  "# comment",
  "description: 'single'",
  "unknown-key: x",
])("rejects %j with its line", (bad) => {
  try {
    parseSkillFile(`---\nname: x\n${bad}\n---\nbody\n`, "x/SKILL.md")
    expect.unreachable()
  } catch (e) {
    expect(e).toBeInstanceOf(FrontmatterError)
    expect((e as FrontmatterError).line).toBe(3)
    expect((e as Error).message).toContain("x/SKILL.md:3")
  }
})

test("rejects a file without frontmatter or without a closing fence", () => {
  expect(() => parseSkillFile("# no frontmatter\n", "x")).toThrow(FrontmatterError)
  expect(() => parseSkillFile("---\nname: x\n", "x")).toThrow(/closing/)
})

test("source files may not set compatibility or disable-model-invocation", () => {
  const withCompat = `---\nname: x\ndescription: "d"\ncompatibility: "c"\n---\n`
  expect(() => parseSkillFile(withCompat, "x", { source: true })).toThrow(/compatibility/)
  const withDmi = `---\nname: x\ndescription: "d"\ndisable-model-invocation: true\n---\n`
  expect(() => parseSkillFile(withDmi, "x", { source: true })).toThrow(/disable-model-invocation/)
  expect(parseSkillFile(withDmi, "x").frontmatter["disable-model-invocation"]).toBe(true)
})

test("skillName", () => {
  expect(skillName("daily-brief", "prefixed")).toBe("determyn-daily-brief")
  expect(skillName("determyn", "prefixed")).toBe("determyn")
  expect(skillName("daily-brief", "bare")).toBe("daily-brief")
})

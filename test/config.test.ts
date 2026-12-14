import { expect, test } from "vitest"
import { contrastWithWhite, loadConfig, validateConfig } from "../generator/config.ts"
import type { SkillConfig } from "../generator/config-types.ts"
import { merge } from "./helpers/merge.ts"

const skill = (name: string, extra: Partial<SkillConfig> = {}): SkillConfig => ({
  name,
  displayName: name,
  shortDescription: name,
  explicitOnly: false,
  writes: "none",
  references: [],
  geminiCommand: false,
  ...extra,
})

test("the real config is valid", async () => {
  expect(validateConfig(await loadConfig("."))).toEqual([])
})

test.each([
  ["openai.shortDescription", { openai: { shortDescription: "x".repeat(31) } }],
  ["openai.defaultPrompts", { openai: { defaultPrompts: ["a", "b", "c", "d"] } }],
  ["keywords", { keywords: ["Sales"] }],
  ["antigravityDescription", { antigravityDescription: "x".repeat(119) }],
  ["registryDescription", { registryDescription: "x".repeat(101) }],
  ["suggestedPrompts", { suggestedPrompts: ["a", "b", "c", "d"] }],
  ["brand.color", { brand: { color: "#FFFF00" } }],
  ["version", { version: "1.0" }],
])("rejects a bad %s", async (field, patch) => {
  expect(validateConfig(merge(await loadConfig("."), patch)).join("\n")).toContain(field)
})

test("onboardingSkill must name an explicit-only skill", async () => {
  const base = await loadConfig(".")
  const bad = merge(base, { skills: [skill("onboarding")], openai: { onboardingSkill: "onboarding" } })
  expect(validateConfig(bad).join("\n")).toContain("openai.onboardingSkill")
  const missing = merge(base, { skills: [], openai: { onboardingSkill: "onboarding" } })
  expect(validateConfig(missing).join("\n")).toContain("openai.onboardingSkill")
  const good = merge(base, {
    skills: [skill("onboarding", { explicitOnly: true })],
    openai: { onboardingSkill: "onboarding" },
  })
  expect(validateConfig(good)).toEqual([])
})

test("skill names are unique kebab-case", async () => {
  const base = await loadConfig(".")
  expect(validateConfig(merge(base, { skills: [skill("a"), skill("a")] })).join("\n")).toContain("skills[1].name")
  expect(validateConfig(merge(base, { skills: [skill("a"), skill("Daily_Brief")] })).join("\n")).toContain("skills[1].name")
})

test("contrastWithWhite('#4B177E') is about 12.19", () => {
  expect(contrastWithWhite("#4B177E")).toBeCloseTo(12.19, 1)
})

import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, test } from "vitest"
import { isWriteTool, loadSourceData, NEVER_IN_PROFILE, PROFILE_TOOLS, type ProfileTool } from "../generator/data.ts"

const FIXTURES = "test/fixtures/data"

type Json = Record<string, any>
function loadWith(mutate: { manifest?: (m: Json) => void; enums?: (e: Json) => void }, allowlist?: readonly string[]) {
  const dir = mkdtempSync(join(tmpdir(), "determyn-data-"))
  cpSync(FIXTURES, dir, { recursive: true })
  const edit = (file: string, fn?: (j: Json) => void) => {
    if (!fn) return
    const path = join(dir, file)
    const json = JSON.parse(readFileSync(path, "utf8"))
    fn(json)
    writeFileSync(path, JSON.stringify(json, null, 2))
  }
  edit("tool-manifest.json", mutate.manifest)
  edit("enums.json", mutate.enums)
  return loadSourceData(dir, allowlist)
}
const tool = (name: string, extra: Partial<Json> = {}) => ({
  name,
  title: name,
  requiredScope: "crm.write",
  scopesNeeded: ["crm.write"],
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  ...extra,
})
const data = loadSourceData(FIXTURES)
const byName = (name: string): ProfileTool => data.tools.find((t) => t.name === name)!

test("loads the fixtures", () => {
  expect(data.tools).toHaveLength(34)
  expect(data.todayRuleKeys).toHaveLength(16)
  expect(data.enums.stage).toContain("CLOSED_WON")
  expect(byName("suggest_email").scopesNeeded).toEqual(["email.read", "email.draft"])
})

test("refuses a tool that is never in the profile", () => {
  expect(() => loadWith({ manifest: (m) => m.tools.push(tool("delete_task")) })).toThrow(
    /delete_task.*never in the profile/,
  )
})

test("refuses a scope that isn't issued", () => {
  expect(() =>
    loadWith({ manifest: (m) => (m.tools[0].requiredScope = "crm.delete") }),
  ).toThrow(/crm\.delete/)
  expect(() =>
    loadWith({ manifest: (m) => (m.tools[0].scopesNeeded = ["crm.read", "import"]) }),
  ).toThrow(/import/)
})

test("refuses scopesNeeded that leaves out requiredScope", () => {
  expect(() =>
    loadWith({ manifest: (m) => (m.tools[0].scopesNeeded = ["crm.write"]) }),
  ).toThrow(/get_account.*scopesNeeded/)
})

test("refuses duplicate tool names", () => {
  expect(() => loadWith({ manifest: (m) => m.tools.push(m.tools[0]) })).toThrow(
    /get_account.*twice/,
  )
})

test("refuses an enum value that isn't a string", () => {
  expect(() => loadWith({ enums: (e) => e.enums.stage.push(3) })).toThrow(/enums/)
})

test("isWriteTool: the read-only hint decides", () => {
  expect(isWriteTool(byName("create_task"))).toBe(true)
  expect(isWriteTool(byName("create_email_draft"))).toBe(true)
  expect(isWriteTool(byName("suggest_email"))).toBe(false) // readOnlyHint true in the manifest
  expect(isWriteTool(byName("get_account"))).toBe(false)
})

test("the deny patterns are generic: they name no tool", () => {
  expect(NEVER_IN_PROFILE.map(String)).toEqual([
    "/^delete_/",
    "/^send_/",
    "/^bulk_/",
    "/^refresh_/",
    "/^regenerate_/",
    "/^(create|update|delete)_calendar/",
  ])
})

test("the reviewed allowlist is exactly today's profile, without the update tools", () => {
  expect([...PROFILE_TOOLS].sort()).toEqual(data.tools.map((t) => t.name).sort())
  expect(PROFILE_TOOLS.some((t) => t.startsWith("update_"))).toBe(false)
})

test("a profile tool that isn't on the allowlist fails", () => {
  expect(() =>
    loadWith({ manifest: (m) => m.tools.push(tool("get_widgets", { requiredScope: "crm.read", scopesNeeded: ["crm.read"] })) }),
  ).toThrow(/get_widgets isn't on the reviewed allowlist/)
})

test("an allowlisted tool missing from the profile fails", () => {
  expect(() => loadWith({ manifest: (m) => (m.tools = m.tools.filter((t: Json) => t.name !== "get_account")) })).toThrow(
    /get_account is on the allowlist but not in the profile/,
  )
})

test("a deny-pattern tool fails even when someone adds it to the allowlist", () => {
  for (const name of ["delete_task", "send_email", "bulk_update_deals", "refresh_entity_summary", "regenerate_brief", "create_calendar_event"])
    expect(() => loadWith({ manifest: (m) => m.tools.push(tool(name)) }, [...PROFILE_TOOLS, name])).toThrow(
      new RegExp(`${name} is never in the profile`),
    )
})

import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { expect, test } from "vitest"
import {
  filterManifest,
  findRuleKeyFile,
  parseEnums,
  parseRuleKeys,
  resolveSha,
  syncSourceData,
} from "../scripts/sync-source-data.ts"

const hints = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
const entry = (name: string, profile: boolean | undefined, scope: string | null = "crm.read") => ({
  name,
  title: name,
  toolset: "crm",
  annotations: hints,
  ...(profile === undefined ? {} : { profile }),
  requiredScope: profile ? scope : null,
  scopesNeeded: profile ? [scope] : null,
})
const manifest = (tools: unknown[]) => JSON.stringify({ $comment: "x", tools }, null, 2)

const RULE_KEY_JAVA = `package x;

/** Rules; the comment mentions public enum RuleKey { too. */
public enum RuleKey {
    TASK_DUE(TASK, 1, List.of(DONE, OPEN)),
    REPLY_OWED(
            REPLY,
            2,
            List.of(OPEN, f(1, 2))),
    MEETING_PREP(MEETING, 1, List.of(PREP));

    public enum Audience { PERSONAL, TEAM_SCOPE }
    private final int band;
}
`
const ENUMS_TS = `import { z } from 'zod';
// com.example: comments are skipped, export const oldEnum = z.enum(['NO']);
export const stageEnum = z.enum([
  'PROSPECTING',
  'CLOSED_WON',
]);
export const leadStatusEnum = z.enum(['NEW', 'CONTACTED']);
export const derivedEnum = stageEnum.exclude(['CLOSED_WON']);
`

function git(dir: string, ...args: string[]) {
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim()
}
function repo(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "determyn-sync-"))
  git(dir, "init", "-q", "-b", "main")
  git(dir, "config", "user.email", "test@example.com")
  git(dir, "config", "user.name", "test")
  git(dir, "config", "commit.gpgsign", "false")
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  git(dir, "add", "-A")
  git(dir, "commit", "-q", "-m", "fixture")
  return dir
}
function repos(tools: unknown[]) {
  const mcpDir = repo({ "tool-manifest.json": manifest(tools), "src/utils/enums.ts": ENUMS_TS })
  const backendDir = repo({ "src/main/java/x/RuleKey.java": RULE_KEY_JAVA, "src/main/java/x/Other.java": "class Other {}\n" })
  return { mcpDir, backendDir, mcpRef: "main", backendRef: "main", allowlist: ["get_account", "create_task", "get_contact"] }
}
const FIVE = [
  entry("get_account", true),
  entry("list_accounts", false),
  entry("create_task", true, "crm.write"),
  entry("delete_task", false),
  entry("get_contact", true),
]

test("keeps profile tools, drops toolset and profile, keeps order", () => {
  const tools = filterManifest(JSON.parse(manifest(FIVE)))
  expect(tools.map((t) => t.name)).toEqual(["get_account", "create_task", "get_contact"])
  expect(tools[1]).toEqual({
    name: "create_task",
    title: "create_task",
    requiredScope: "crm.write",
    scopesNeeded: ["crm.write"],
    annotations: hints,
  })
})

test("refuses a manifest without profile fields", () => {
  expect(() => filterManifest(JSON.parse(manifest([entry("get_account", undefined)])))).toThrow(
    /no profile fields/,
  )
})

test("refuses a manifest with profile on some tools only", () => {
  expect(() =>
    filterManifest(JSON.parse(manifest([entry("get_account", true), entry("get_contact", undefined)]))),
  ).toThrow(/get_contact.*profile/)
})

test("parseEnums reads multi-line literals and skips derived enums and comments", () => {
  expect(
    parseEnums("// x\nexport const fooEnum = z.enum([\n  'A',\n  'B',\n]);\nexport const barEnum = fooEnum.exclude(['A']);"),
  ).toEqual({ foo: ["A", "B"] })
  expect(parseEnums(ENUMS_TS)).toEqual({ stage: ["PROSPECTING", "CLOSED_WON"], leadStatus: ["NEW", "CONTACTED"] })
})

test("parseRuleKeys reads constants with multi-line arguments", () => {
  expect(parseRuleKeys(RULE_KEY_JAVA)).toEqual(["TASK_DUE", "REPLY_OWED", "MEETING_PREP"])
})

test("findRuleKeyFile fails unless exactly one file declares the enum", () => {
  const one = repo({ "a/RuleKey.java": RULE_KEY_JAVA })
  expect(findRuleKeyFile(one, resolveSha(one, "main"))).toBe("a/RuleKey.java")
  const none = repo({ "a/Other.java": "class Other {}\n" })
  expect(() => findRuleKeyFile(none, resolveSha(none, "main"))).toThrow(/found 0/)
  const two = repo({ "a/RuleKey.java": RULE_KEY_JAVA, "b/RuleKey.java": RULE_KEY_JAVA })
  expect(() => findRuleKeyFile(two, resolveSha(two, "main"))).toThrow(/found 2/)
})

test("syncs all three files and validates them", () => {
  const opts = repos(FIVE)
  const out = mkdtempSync(join(tmpdir(), "determyn-out-"))
  const files = syncSourceData({ ...opts, out })
  expect([...files.keys()].sort()).toEqual(["enums.json", "today-rule-keys.json", "tool-manifest.json"])
  expect(readdirSync(out).sort()).toEqual(["enums.json", "today-rule-keys.json", "tool-manifest.json"])
  const tools = JSON.parse(files.get("tool-manifest.json")!)
  expect(tools.source.commit).toBe(resolveSha(opts.mcpDir, "main"))
  expect(tools.tools).toHaveLength(3)
  expect(JSON.parse(files.get("today-rule-keys.json")!).ruleKeys).toEqual(["TASK_DUE", "REPLY_OWED", "MEETING_PREP"])
})

test("writes nothing when validation fails", () => {
  const opts = repos([...FIVE, entry("delete_account", true, "crm.write")])
  const out = mkdtempSync(join(tmpdir(), "determyn-out-"))
  expect(() => syncSourceData({ ...opts, out })).toThrow(/delete_account.*never in the profile/)
  expect(readdirSync(out)).toEqual([])
})

test("the output names no private path or repo", () => {
  const opts = repos(FIVE)
  const files = syncSourceData({ ...opts, out: mkdtempSync(join(tmpdir(), "determyn-out-")) })
  for (const text of files.values()) expect(text).not.toMatch(/src\/main|RuleKey\.java|backend|com\.example|toolset/)
})

test("refuses a profile tool that isn't on the reviewed allowlist, and writes nothing", () => {
  const opts = repos([...FIVE, entry("get_widgets", true)])
  const out = mkdtempSync(join(tmpdir(), "determyn-out-"))
  expect(() => syncSourceData({ ...opts, out })).toThrow(/get_widgets isn't on the reviewed allowlist/)
  expect(readdirSync(out)).toEqual([])
})

test("syncs from service folders inside one repository", () => {
  const root = repo({
    "services/mcp/tool-manifest.json": manifest(FIVE),
    "services/mcp/src/utils/enums.ts": ENUMS_TS,
    "services/backend/src/main/java/x/RuleKey.java": RULE_KEY_JAVA,
    "services/other/RuleKey.java": RULE_KEY_JAVA,
  })
  const mcpDir = join(root, "services/mcp")
  const backendDir = join(root, "services/backend")
  expect(findRuleKeyFile(backendDir, resolveSha(backendDir, "main"))).toBe("src/main/java/x/RuleKey.java")
  const files = syncSourceData({
    mcpDir,
    backendDir,
    mcpRef: "main",
    backendRef: "main",
    allowlist: ["get_account", "create_task", "get_contact"],
    out: mkdtempSync(join(tmpdir(), "determyn-out-")),
  })
  expect(JSON.parse(files.get("tool-manifest.json")!).tools).toHaveLength(3)
  expect(Object.keys(JSON.parse(files.get("enums.json")!).enums)).toEqual(["stage", "leadStatus"])
  expect(JSON.parse(files.get("today-rule-keys.json")!).ruleKeys).toEqual(["TASK_DUE", "REPLY_OWED", "MEETING_PREP"])
})

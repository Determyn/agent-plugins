import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, expect, test } from "vitest"
import { expectSet, guardRealHome, isolatedEnv } from "../scripts/smoke/lib.ts"

const saved = { ...process.env }
afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
  Object.assign(process.env, saved)
})

test("isolatedEnv drops parent agent variables and roots every home in base", () => {
  process.env.CLAUDECODE = "1"
  process.env.GITHUB_TOKEN = "x"
  process.env.ANTHROPIC_API_KEY = "x"
  process.env.GOOGLE_CLOUD_PROJECT = "x"
  process.env.OPENAI_API_KEY = "x"
  const base = join(tmpdir(), "b")
  const env = isolatedEnv(base)
  for (const k of ["CLAUDECODE", "GITHUB_TOKEN", "ANTHROPIC_API_KEY", "GOOGLE_CLOUD_PROJECT", "OPENAI_API_KEY"])
    expect(env[k], k).toBeUndefined()
  for (const k of ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME", "CLAUDE_CONFIG_DIR", "CODEX_HOME", "COPILOT_HOME", "GEMINI_CLI_HOME", "ANTIGRAVITY_GEMINI_DIR"])
    expect(env[k]?.startsWith(base), k).toBe(true)
  expect(env.DISABLE_AUTOUPDATER).toBe("1")
  expect(Object.keys(env).some((k) => k.toUpperCase() === "PATH")).toBe(true)
})

test("guardRealHome reports a determyn path or config written under an agent dir", () => {
  const home = mkdtempSync(join(tmpdir(), "determyn-realhome-"))
  mkdirSync(join(home, ".claude", "projects", "x"), { recursive: true })
  const guard = guardRealHome(home)
  expect(guard()).toEqual([])
  writeFileSync(join(home, ".claude", "projects", "x", "session.jsonl"), "unrelated activity\n")
  mkdirSync(join(home, ".gemini"), { recursive: true })
  writeFileSync(join(home, ".gemini", "settings.json"), "{}")
  expect(guard()).toEqual([])
  mkdirSync(join(home, ".claude", "plugins", "marketplaces", "determyn"), { recursive: true })
  writeFileSync(join(home, ".gemini", "settings.json"), '{"mcpServers":{"determyn":{}}}')
  expect(guard()).toEqual(["~/.claude/plugins/marketplaces/determyn", "~/.gemini/settings.json"])
})

test("expectSet names missing and extra items", () => {
  expect(() => expectSet(["a", "c"], ["a", "b"], "skills")).toThrow("skills: missing [b], extra [c]")
  expect(() => expectSet(["a"], ["a"], "skills")).not.toThrow()
})

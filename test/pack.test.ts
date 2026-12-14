import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { expect, test } from "vitest"
import { pack } from "../generator/pack.ts"
import { zipEntries } from "./helpers/zip.ts"

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "determyn-pack-"))
  const git = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" })
  git("init", "-q", "-b", "main")
  git("config", "user.email", "test@example.com")
  git("config", "user.name", "test")
  git("config", "commit.gpgsign", "false")
  const files: Record<string, string> = {
    "plugins/codex/determyn/plugin.json": "{}\n",
    "plugins/codex/determyn/skills/a/SKILL.md": "a\n",
    "plugins/antigravity/determyn/.antigravity-plugin/plugin.json": "{}\n",
    "plugins/gemini-agent/determyn/.gemini-plugin/plugin.json": "{}\n",
    "gemini-extension.json": "{}\n",
    "GEMINI.md": "g\n",
    "commands/determyn/a.toml": "x\n",
    "skills/determyn-a/SKILL.md": "a\n",
    "README.md": "r\n",
    "LICENSE": "l\n",
    "src/plugin.config.ts": "x\n",
  }
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true })
    writeFileSync(join(dir, p), t)
  }
  git("add", "-A")
  git("commit", "-q", "-m", "init")
  return dir
}

test("the OpenAI zip has one top-level determyn/ folder and nothing beside it", () => {
  const dir = repo()
  const out = pack(dir, join(dir, "dist"))
  expect(out.map((p) => basename(p)).sort()).toEqual([
    "determyn-antigravity.zip",
    "determyn-gemini-agent.zip",
    "determyn-openai.zip",
    "determyn.zip",
  ])
  const entries = zipEntries(join(dir, "dist", "determyn-openai.zip"))
  expect(entries.length).toBeGreaterThan(0)
  for (const e of entries) expect(e.startsWith("determyn/")).toBe(true)
  expect(entries).toContain("determyn/plugin.json")
  expect(entries).toContain("determyn/skills/a/SKILL.md")
  expect(zipEntries(join(dir, "dist", "determyn-antigravity.zip"))).toContain("determyn/.antigravity-plugin/plugin.json")
})

test("the Gemini CLI zip has the manifest at its root and no plugins/", () => {
  const dir = repo()
  pack(dir, join(dir, "dist"))
  const entries = zipEntries(join(dir, "dist", "determyn.zip"))
  expect(entries).toContain("gemini-extension.json")
  expect(entries).toContain("skills/determyn-a/SKILL.md")
  expect(entries).toContain("commands/determyn/a.toml")
  expect(entries.some((e) => e.startsWith("plugins/") || e.startsWith("src/"))).toBe(false)
})

test("pack refuses an uncommitted change to a shipped file", () => {
  const dir = repo()
  writeFileSync(join(dir, "plugins/codex/determyn/plugin.json"), '{"changed":true}\n')
  expect(() => pack(dir, join(dir, "dist"))).toThrow(/uncommitted/)
})

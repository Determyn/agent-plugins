import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { expect, test } from "vitest"
import { checkVersion, compareSemver } from "../../generator/checks/version.ts"

const config = (v: string) => `export default defineConfig({\n  name: "determyn",\n  version: "${v}",\n})\n`
const manifest = (v: string) => JSON.stringify({ name: "determyn", version: v })
const MANIFEST = "plugins/claude/determyn/.claude-plugin/plugin.json"

function repo(base: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "determyn-version-"))
  const git = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" })
  git("init", "-q", "-b", "main")
  git("config", "user.email", "test@example.com")
  git("config", "user.name", "test")
  git("config", "commit.gpgsign", "false")
  const commit = (files: Record<string, string>, msg: string) => {
    for (const [p, t] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, p)), { recursive: true })
      writeFileSync(join(dir, p), t)
    }
    git("add", "-A")
    git("commit", "-q", "--allow-empty", "-m", msg)
  }
  commit(base, "base")
  git("branch", "base")
  return { dir, commit }
}
const BASE = { "src/plugin.config.ts": config("0.1.0"), [MANIFEST]: manifest("0.1.0"), "CHANGELOG.md": "# Changelog\n\n## 0.1.0\n" }

test("a generated change without a bump fails", () => {
  const { dir, commit } = repo(BASE)
  commit({ "plugins/claude/determyn/README.md": "changed\n" }, "edit")
  expect(checkVersion(dir, "base").join("\n")).toMatch(/0\.1\.0.*raise/)
})

test("a bump without a changelog section fails", () => {
  const { dir, commit } = repo(BASE)
  commit({ "src/skills/x/SKILL.md": "x\n", "src/plugin.config.ts": config("0.2.0") }, "bump")
  expect(checkVersion(dir, "base").join("\n")).toMatch(/CHANGELOG\.md.*## 0\.2\.0/)
})

test("a bump with a changelog section passes", () => {
  const { dir, commit } = repo(BASE)
  commit(
    { "data/enums.json": "{}\n", "src/plugin.config.ts": config("0.2.0"), "CHANGELOG.md": "# Changelog\n\n## 0.2.0\n\n## 0.1.0\n" },
    "bump",
  )
  expect(checkVersion(dir, "base")).toEqual([])
})

test("a generator-only change needs no bump", () => {
  const { dir, commit } = repo(BASE)
  commit({ "generator/x.ts": "x\n", "test/x.test.ts": "x\n", "CONTRIBUTING.md": "x\n", ".github/workflows/ci.yml": "x\n" }, "tooling")
  expect(checkVersion(dir, "base")).toEqual([])
})

test("no package at the base passes (first release)", () => {
  const { dir, commit } = repo({ "README.md": "x\n" })
  commit(BASE, "first")
  expect(checkVersion(dir, "base")).toEqual([])
})

test("compareSemver", () => {
  expect(compareSemver("0.10.0", "0.9.1")).toBeGreaterThan(0)
  expect(compareSemver("1.0.0", "1.0.0")).toBe(0)
  expect(compareSemver("0.1.0", "0.1.1")).toBeLessThan(0)
})

import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { expect, test } from "vitest"
import { denylistProblem, scanHistory, scanRepo, scanText, withoutTrailers } from "../../generator/checks/public-safety.ts"

const ALLOWED = { emails: ["support@determyn.com", "security@determyn.com"] }
const rules = (text: string) => scanText("x.md", text, ALLOWED).map((f) => f.rule)

test("flags a non-public determyn host", () => {
  const finding = scanText("x.md", "see https://mcp." + "staging" + ".determyn.com/mcp", ALLOWED)[0]
  expect(finding).toMatchObject({ path: "x.md", line: 1, rule: "host" })
})

test("allows the public hosts and the configured emails", () => {
  const text = "https://determyn.com https://www.determyn.com https://app.determyn.com/x https://mcp.determyn.com/mcp support@determyn.com security@determyn.com dev@example.com"
  expect(rules(text)).toEqual([])
})

test("flags another Determyn repo, an ARN, a key shape, a private IP, a cloud host and an account id", () => {
  expect(rules("github.com/Determyn/" + "web" + "app")).toEqual(["repo"])
  expect(rules("Determyn/agent-plugins is fine")).toEqual([])
  expect(rules("arn:" + "aws:iam::x")).toContain("arn")
  expect(rules("dtm_" + "a".repeat(36))).toEqual(["api-key"])
  expect(rules("10.0." + "3.4 and 192.168." + "1.2 and 172.20." + "0.1")).toEqual(["private-ip", "private-ip", "private-ip"])
  expect(rules("x.execute-" + "api.us-east-1." + "amazon" + "aws.com")).toContain("cloud-host")
  expect(rules("http://localhost:" + "8080/")).toEqual(["cloud-host"])
  expect(rules("account " + "1234567" + "89012")).toEqual(["account-id"])
  expect(rules("ops@" + "determyn.com")).toEqual(["email"])
})

test("decodes percent-encoded URLs before scanning", () => {
  expect(rules("connectorUrl=https%3A%2F%2Fmcp.determyn.com%2Fmcp")).toEqual([])
  expect(rules("connectorUrl=https%3A%2F%2Fmcp." + "dev" + ".determyn.com%2Fmcp")).toEqual(["host"])
  expect(rules("see Determyn/agent-plugins.")).toEqual([])
})

test("extra patterns from a denylist", () => {
  expect(scanText("x.md", "the old-" + "name here", { ...ALLOWED, extra: [/old-name/] }).map((f) => f.rule)).toEqual(["denylist"])
})

function repo(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "determyn-public-"))
  const git = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" })
  git("init", "-q", "-b", "main")
  git("config", "user.email", "test@example.com")
  git("config", "user.name", "test")
  git("config", "commit.gpgsign", "false")
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true })
    writeFileSync(join(dir, p), t)
  }
  git("add", "-A", "-f")
  git("commit", "-q", "-m", "init")
  return { dir, git }
}

test("flags a tracked dev-build file and scans untracked ones", () => {
  const { dir } = repo({ "dev-build/x.json": "{}", "README.md": "ok\n" })
  writeFileSync(join(dir, "new.md"), "Determyn/" + "infra" + "structure\n")
  const found = scanRepo(dir, ALLOWED).map((f) => `${f.rule} ${f.path}`)
  expect(found).toEqual(["dev-build dev-build/x.json", "repo new.md"])
})

test("scans commit messages and skips the co-author trailer", () => {
  const { dir, git } = repo({ "a.md": "a\n" })
  writeFileSync(join(dir, "b.md"), "b\n")
  git("add", "b.md")
  git("commit", "-q", "-m", "deploy to https://app." + "preview" + ".determyn.com\n\nCo-Authored-By: X <x@" + "anthropic.com>")
  const found = scanHistory(dir, "HEAD~1..HEAD", ALLOWED)
  expect(found.map((f) => f.rule)).toEqual(["host"])
  expect(found[0].path).toMatch(/^commit [0-9a-f]{7}/)
})

test("--denylist must be outside the repo", () => {
  const { dir } = repo({ "a.md": "a\n" })
  expect(denylistProblem(dir, join(dir, "deny.txt"))).toMatch(/outside/)
  expect(denylistProblem(dir, join(tmpdir(), "deny.txt"))).toBeNull()
})

test("skips Signed-off-by and Co-authored-by only in the closing trailer block", () => {
  const { dir, git } = repo({ "a.md": "a\n" })
  const outside = "dev@" + "outside-contributor.org"
  writeFileSync(join(dir, "b.md"), "b\n")
  git("add", "b.md")
  git("commit", "-q", "-m", `docs: fix a typo\n\nSigned-off-by: Dev <${outside}>\nCo-authored-by: Pal <${outside}>`)
  expect(scanHistory(dir, "HEAD~1..HEAD", ALLOWED)).toEqual([])
  writeFileSync(join(dir, "c.md"), "c\n")
  git("add", "c.md")
  git("commit", "-q", "-m", `docs: another\n\nSigned-off-by: Dev <${outside}> wrote this mid-message\n\nThe end.`)
  expect(scanHistory(dir, "HEAD~1..HEAD", ALLOWED).map((f) => f.rule)).toEqual(["email"])
})

test("a trailer block needs a blank line before it", () => {
  const signoff = "Signed-off-by: Dev <dev@" + "outside-contributor.org>"
  expect(withoutTrailers(signoff)).toBe(signoff)
  expect(withoutTrailers(`fix: x\n${signoff}`)).toContain("dev@")
  expect(withoutTrailers(`fix: x\n\n${signoff}\n`)).not.toContain("dev@")
})

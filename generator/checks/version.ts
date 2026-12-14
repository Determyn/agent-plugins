import { execFileSync } from "node:child_process"
import { OWNED } from "../files.ts"

const MANIFEST = "plugins/claude/determyn/.claude-plugin/plugin.json"

export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0)
  return 0
}

const shipped = (path: string) =>
  path.startsWith("src/") ||
  path.startsWith("data/") ||
  OWNED.dirs.some((d) => path.startsWith(d)) ||
  OWNED.files.includes(path)

// A change to what ships raises the one version and adds its CHANGELOG section.
export function checkVersion(root: string, baseRef: string): string[] {
  const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: "pipe" })
  const changed = git("diff", "--name-only", `${baseRef}...HEAD`).split("\n").filter(Boolean).filter(shipped)
  if (changed.length === 0) return []
  let base: string
  try {
    base = JSON.parse(git("show", `${baseRef}:${MANIFEST}`)).version
  } catch {
    return [] // no package at the base: the first release
  }
  const head = /\bversion:\s*"([^"]+)"/.exec(git("show", "HEAD:src/plugin.config.ts"))?.[1] ?? ""
  const problems: string[] = []
  if (!/^\d+\.\d+\.\d+$/.test(head) || compareSemver(head, base) <= 0)
    problems.push(
      `version ${head} must be raised above the base's ${base}: shipped files changed (${changed.slice(0, 5).join(", ")}${changed.length > 5 ? ", …" : ""})`,
    )
  let changelog = ""
  try {
    changelog = git("show", "HEAD:CHANGELOG.md")
  } catch {
    // reported below
  }
  if (!changelog.split(/\r?\n/).includes(`## ${head}`)) problems.push(`CHANGELOG.md has no "## ${head}" section`)
  return problems
}

import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"

const SHIPPED = ["plugins", "skills", "commands", "gemini-extension.json", "GEMINI.md", "README.md", "LICENSE"]

// Release archives from the committed tree only (git archive), so nothing uncommitted can ship.
export function pack(root: string, outDir: string): string[] {
  const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" })
  const dirty = git("status", "--porcelain", "--", ...SHIPPED).trim()
  if (dirty) throw new Error(`uncommitted changes to shipped files:\n${dirty}`)
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(outDir, { recursive: true })
  const archives: [string, string[]][] = [
    ["determyn-openai.zip", ["--prefix=determyn/", "HEAD:plugins/codex/determyn"]],
    ["determyn-antigravity.zip", ["--prefix=determyn/", "HEAD:plugins/antigravity/determyn"]],
    ["determyn-gemini-agent.zip", ["--prefix=determyn/", "HEAD:plugins/gemini-agent/determyn"]],
    ["determyn.zip", ["HEAD", "gemini-extension.json", "GEMINI.md", "commands", "skills", "README.md", "LICENSE"]],
  ]
  return archives.map(([name, args]) => {
    const out = join(outDir, name)
    git("archive", "--format=zip", "-o", out, ...args)
    return out
  })
}

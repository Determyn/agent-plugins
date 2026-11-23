import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

export type FileMap = Map<string, string | Uint8Array> // posix path from the repo root → UTF-8 LF text or bytes
export interface Drift {
  path: string
  kind: "missing" | "changed" | "extra"
}

// Everything under these dirs, and these files, belongs to the generator.
export const OWNED: { dirs: string[]; files: string[] } = {
  dirs: ["plugins/", "skills/", "commands/"],
  files: [".claude-plugin/marketplace.json", ".agents/plugins/marketplace.json", ".cursor-plugin/marketplace.json", ".github/plugin/marketplace.json", "GEMINI.md", "gemini-extension.json", "server.json", "README.md", "AGENTS.md"],
}

export function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n"
}

const bytesOf = (content: string | Uint8Array) =>
  typeof content === "string" ? Buffer.from(content, "utf8") : Buffer.from(content)

function walk(root: string, dir: string, out: string[]) {
  let entries
  try {
    entries = readdirSync(join(root, dir), { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const path = `${dir}${entry.name}`
    if (entry.isDirectory()) walk(root, `${path}/`, out)
    else out.push(path)
  }
}

// Files on disk that the generator owns.
export function ownedOnDisk(root: string): string[] {
  const out: string[] = []
  for (const dir of OWNED.dirs) walk(root, dir, out)
  for (const file of OWNED.files) if (existsSync(join(root, file))) out.push(file)
  return out.sort()
}

export function checkFiles(root: string, files: FileMap): Drift[] {
  const drift: Drift[] = []
  for (const [path, content] of files) {
    const full = join(root, path)
    if (!existsSync(full)) drift.push({ path, kind: "missing" })
    else if (!readFileSync(full).equals(bytesOf(content))) drift.push({ path, kind: "changed" })
  }
  for (const path of ownedOnDisk(root)) if (!files.has(path)) drift.push({ path, kind: "extra" })
  return drift
}

function pruneEmptyDirs(root: string, dir: string) {
  const full = join(root, dir)
  if (!existsSync(full) || !lstatSync(full).isDirectory()) return
  for (const entry of readdirSync(full, { withFileTypes: true }))
    if (entry.isDirectory()) pruneEmptyDirs(root, `${dir}${entry.name}/`)
  if (readdirSync(full).length === 0 && !OWNED.dirs.includes(dir)) rmdirSync(full)
}

export function writeFiles(root: string, files: FileMap): { written: number; deleted: number } {
  let written = 0
  let deleted = 0
  for (const drift of checkFiles(root, files)) {
    const full = join(root, drift.path)
    if (drift.kind === "extra") {
      rmSync(full, { force: true })
      deleted++
    } else {
      mkdirSync(dirname(full), { recursive: true })
      writeFileSync(full, bytesOf(files.get(drift.path)!))
      written++
    }
  }
  for (const dir of OWNED.dirs) pruneEmptyDirs(root, dir)
  return { written, deleted }
}

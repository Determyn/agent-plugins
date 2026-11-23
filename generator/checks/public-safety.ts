// Generic on purpose: the scanner names nothing private. Private names go in a --denylist file kept outside the repo.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join, relative, resolve, isAbsolute } from "node:path"

export interface Finding {
  path: string
  line: number
  rule: string
  match: string
}
export interface ScanOptions {
  emails: string[] // the config's author and security addresses
  extra?: RegExp[] // the maintainer's denylist
}

const PUBLIC_HOSTS = new Set(["determyn.com", "www.determyn.com", "app.determyn.com", "mcp.determyn.com"])
const RESERVED_EMAIL_DOMAIN = /@(example\.(com|org|net)|[a-z0-9.-]+\.(example|test|invalid))$/i

const RULES: { rule: string; re: RegExp; allow?: (m: RegExpExecArray, opts: ScanOptions) => boolean }[] = [
  { rule: "host", re: /\b(?:[a-z0-9-]+\.)+determyn\.com\b/gi, allow: (m) => PUBLIC_HOSTS.has(m[0].toLowerCase()) },
  {
    rule: "email",
    re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    allow: (m, o) => o.emails.includes(m[0].toLowerCase()) || RESERVED_EMAIL_DOMAIN.test(m[0]),
  },
  // Character classes keep this file from matching its own patterns.
  { rule: "cloud-host", re: /amazonaws[.]com|execute[-]api|[.]internal\b|\blocalhost:[0-9]+/gi },
  { rule: "arn", re: /\barn:aws[a-z-]*:/g },
  {
    rule: "private-ip",
    re: /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/g,
  },
  { rule: "api-key", re: /\bdtm_[0-9A-Za-z]{36}\b/g },
  { rule: "repo", re: /\bDetermyn\/([A-Za-z0-9._-]*[A-Za-z0-9_-])/g, allow: (m) => m[1] === "agent-plugins" },
  { rule: "account-id", re: /(?<![\w.:/+=-])\d{12}(?![\w.])/g },
]

export function scanText(path: string, text: string, opts: ScanOptions): Finding[] {
  const findings: Finding[] = []
  // Percent-decoded, so an encoded URL is scanned as the URL it is.
  const lines = text
    .split("\n")
    .map((l) => l.replace(/%([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))))
  lines.forEach((line, i) => {
    for (const { rule, re, allow } of RULES)
      for (const m of line.matchAll(re)) if (!allow?.(m as RegExpExecArray, opts)) findings.push({ path, line: i + 1, rule, match: m[0] })
    for (const re of opts.extra ?? [])
      for (const m of line.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")))
        findings.push({ path, line: i + 1, rule: "denylist", match: m[0] })
  })
  return findings
}

const git = (root: string, args: string[]) =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })

// Tracked files plus untracked ones that aren't ignored; text files only.
export function scanRepo(root: string, opts: ScanOptions): Finding[] {
  const paths = [...new Set(git(root, ["ls-files", "--cached", "--others", "--exclude-standard"]).split("\n").filter(Boolean))].sort()
  const findings: Finding[] = []
  for (const path of paths) {
    if (path.startsWith("dev-build/")) findings.push({ path, line: 0, rule: "dev-build", match: path })
    let bytes: Buffer
    try {
      bytes = readFileSync(join(root, path))
    } catch {
      continue // deleted in the working tree
    }
    if (bytes.includes(0)) continue
    findings.push(...scanText(path, bytes.toString("utf8"), opts))
  }
  return findings
}

const SKIPPED_TRAILERS = /^(co-authored-by|signed-off-by):/i
const TRAILER = /^[A-Za-z][A-Za-z0-9-]*: \S/

// Blanks Co-authored-by and Signed-off-by lines, but only in the message's closing trailer block:
// their addresses are contributors' own. The same line anywhere else is scanned.
export function withoutTrailers(message: string): string {
  const lines = message.replace(/\s+$/, "").split("\n")
  let start = lines.length
  while (start > 0 && TRAILER.test(lines[start - 1])) start--
  if (start === lines.length || start === 0 || lines[start - 1].trim() !== "") return lines.join("\n")
  return lines.map((l, i) => (i >= start && SKIPPED_TRAILERS.test(l) ? "" : l)).join("\n")
}

// Commit messages in a range, without the contributor trailers.
export function scanHistory(root: string, range: string, opts: ScanOptions): Finding[] {
  const out = git(root, ["log", "--format=%H%x00%B%x1e", range])
  const findings: Finding[] = []
  for (const record of out.split("\x1e")) {
    const [sha, message] = record.replace(/^\n/, "").split("\0")
    if (!sha || message === undefined) continue
    findings.push(...scanText(`commit ${sha.slice(0, 7)}`, withoutTrailers(message), opts))
  }
  return findings
}

export function denylistProblem(root: string, file: string): string | null {
  const rel = relative(resolve(root), resolve(file))
  if (!rel.startsWith("..") && !isAbsolute(rel)) return "the denylist must sit outside the repository"
  return null
}

export function readDenylist(file: string): RegExp[] {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => new RegExp(l, "gi"))
}

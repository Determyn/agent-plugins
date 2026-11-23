// Host CLIs run only in throwaway homes: nothing reads or writes the real one.
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"

export interface HostRun {
  home: string
  env: NodeJS.ProcessEnv
}

const KEEP = ["PATH", "LANG", "TERM", "TMPDIR", "TEMP", "TMP", "SYSTEMROOT", "COMSPEC", "PATHEXT", "WINDIR", "NPM_CONFIG_CACHE"]
// A live agent session elsewhere writes transcripts, backups and logs here; they never hold an install.
const SKIP_DIRS = new Set(["projects", "backups", "todos", "shell-snapshots", "file-history", "debug", "session-env", "logs", "statsig", "node_modules"])
const CONFIG_DIRS = new Set(["plugins", "extensions", "config"])
const AGENT_DIRS = [".claude", ".codex", ".copilot", ".gemini", ".agents", ".cursor", ".antigravity"]

// An allowlist of the parent's variables, with every home and agent config dir under base.
export function isolatedEnv(base: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(process.env)) if (KEEP.includes(key.toUpperCase())) env[key] = value
  const at = (...parts: string[]) => join(base, ...parts)
  Object.assign(env, {
    HOME: base,
    USERPROFILE: base,
    APPDATA: at("AppData", "Roaming"),
    LOCALAPPDATA: at("AppData", "Local"),
    XDG_CONFIG_HOME: at(".config"),
    XDG_DATA_HOME: at(".local", "share"),
    XDG_STATE_HOME: at(".local", "state"),
    XDG_CACHE_HOME: at(".cache"),
    CLAUDE_CONFIG_DIR: at(".claude"),
    CODEX_HOME: at(".codex"),
    COPILOT_HOME: at(".copilot"),
    GEMINI_CLI_HOME: base,
    ANTIGRAVITY_GEMINI_DIR: at(".gemini"),
    DISABLE_AUTOUPDATER: "1",
    AGY_CLI_DISABLE_AUTO_UPDATE: "true",
    CI: "1",
    NO_COLOR: "1",
  })
  return env
}

// What a smoke run could leave in the real home: any path named "determyn" under an agent dir,
// and any small config file there that mentions it. A live agent session elsewhere doesn't trip it.
function snapshot(home: string): Map<string, number> {
  const seen = new Map<string, number>()
  const walk = (dir: string, rel: string, depth: number) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const path = join(dir, e.name)
      const relPath = `${rel}/${e.name}`
      let mtime = 0
      try {
        mtime = statSync(path).mtimeMs
      } catch {
        continue
      }
      if (e.name.includes("determyn")) seen.set(relPath, mtime)
      else if (e.isFile() && (depth === 1 || CONFIG_DIRS.has(rel.split("/").at(-1)!)) && statSync(path).size < 256 * 1024) {
        try {
          if (readFileSync(path, "utf8").includes("determyn")) seen.set(relPath, mtime)
        } catch {
          // unreadable: skip
        }
      }
      if (e.isDirectory() && depth < 5 && !SKIP_DIRS.has(e.name)) walk(path, relPath, depth + 1)
    }
  }
  for (const dir of AGENT_DIRS) walk(join(home, dir), `~/${dir}`, 1)
  return seen
}

export function guardRealHome(home: string = homedir()): () => string[] {
  const before = snapshot(home)
  return () => {
    const after = snapshot(home)
    const changed: string[] = []
    for (const [path, mtime] of after) if (before.get(path) !== mtime) changed.push(path)
    for (const path of before.keys()) if (!after.has(path)) changed.push(path)
    return changed.sort()
  }
}

const quote = (arg: string) => (/[\s"]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg)

// Returns stdout; with `merge`, stdout and stderr together (Gemini CLI prints its lists on stderr).
export function runCli(
  command: string,
  args: string[],
  run: HostRun,
  opts: { input?: string; timeoutMs?: number; cwd?: string; allowFailure?: boolean; merge?: boolean } = {},
): string {
  const windows = process.platform === "win32"
  const result = spawnSync(windows ? [command, ...args].map(quote).join(" ") : command, windows ? [] : args, {
    env: run.env,
    cwd: opts.cwd ?? run.home,
    input: opts.input ?? "",
    timeout: opts.timeoutMs ?? 180_000,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: windows, // npm CLIs are .cmd shims on Windows
  })
  const both = `${result.stdout ?? ""}${result.stderr ?? ""}`
  if (result.status !== 0 && !opts.allowFailure)
    throw new Error(`${command} ${args.join(" ")} exited ${result.status ?? result.signal}:
${both}`)
  return opts.merge ? both : (result.stdout ?? "")
}

export function expectSet(actual: string[], expected: string[], what: string): void {
  const missing = expected.filter((x) => !actual.includes(x))
  const extra = actual.filter((x) => !expected.includes(x))
  if (missing.length || extra.length)
    throw new Error(`${what}: missing [${missing.join(", ")}], extra [${extra.join(", ")}]`)
}

export function expectThat(ok: boolean, what: string): void {
  if (!ok) throw new Error(what)
}

export async function withHost(name: string, fn: (run: HostRun) => Promise<void>): Promise<void> {
  const home = mkdtempSync(join(tmpdir(), `determyn-smoke-${name}-`))
  const guard = guardRealHome()
  const env = isolatedEnv(home)
  // Some hosts refuse a config dir that doesn't exist yet (Codex's CODEX_HOME).
  for (const value of Object.values(env)) if (value && value !== home && value.startsWith(home)) mkdirSync(value, { recursive: true })
  try {
    await fn({ home, env })
  } finally {
    const changed = guard()
    if (existsSync(home)) rmSync(home, { recursive: true, force: true, maxRetries: 3 })
    if (changed.length) throw new Error(`${name}: the real home changed: ${changed.join(", ")}`)
  }
}

export type HostCli = "claude" | "codex" | "copilot" | "gemini" | "skills" | "agy" | "mcp-publisher" | "skills-ref"
const NPM_CLIS = ["claude", "codex", "copilot", "gemini", "skills"]

export interface SmokeContext {
  root: string
  version: string
  mcpUrl: string
  bare: string[] // every skill, bare
  prefixed: string[] // every skill as root skills/ and the Gemini Agent name it
  implicit: string[] // bare names of skills a model may invoke on its own
  commands: string[] // Gemini CLI command files
  cli: (name: HostCli) => { command: string; prefix: string[] }
}

// In CI every CLI is on PATH (ci/install-hosts.sh); --via-npx runs the pinned npm ones through npx,
// and skills-ref through uvx, for local runs.
export function cliResolver(root: string, viaNpx: boolean): SmokeContext["cli"] {
  const hosts = JSON.parse(readFileSync(join(root, "ci", "hosts.json"), "utf8"))
  return (name) => {
    if (viaNpx && NPM_CLIS.includes(name)) return { command: "npx", prefix: ["-y", hosts[name].npm] }
    if (viaNpx && name === "skills-ref") {
      const { git, commit, subdirectory } = hosts.skillsRef
      return { command: "uvx", prefix: ["--from", `git+${git}@${commit}#subdirectory=${subdirectory}`, "skills-ref"] }
    }
    return { command: name, prefix: [] }
  }
}

export function host(ctx: SmokeContext, run: HostRun, name: HostCli) {
  const { command, prefix } = ctx.cli(name)
  return (args: string[], opts: Parameters<typeof runCli>[3] = {}) =>
    runCli(command, [...prefix, ...args], run, { timeoutMs: 600_000, ...opts })
}

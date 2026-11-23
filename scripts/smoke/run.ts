// npm run smoke [-- [--via-npx] [claude codex copilot agy gemini]]: install the packages into
// throwaway homes and check that every skill and the MCP server loaded.
import { execFileSync } from "node:child_process"
import { resolve } from "node:path"
import { parseArgs } from "node:util"
import { loadModel } from "../../generator/model.ts"
import { skillName } from "../../generator/skills/names.ts"
import { smokeAgy } from "./agy.ts"
import { smokeClaude } from "./claude.ts"
import { smokeCodex } from "./codex.ts"
import { smokeCopilot } from "./copilot.ts"
import { smokeGemini } from "./gemini.ts"
import { cliResolver, type SmokeContext } from "./lib.ts"

const HOSTS: Record<string, (ctx: SmokeContext) => Promise<void>> = {
  claude: smokeClaude,
  codex: smokeCodex,
  copilot: smokeCopilot,
  agy: smokeAgy,
  gemini: smokeGemini,
}

export async function smokeContext(root: string, viaNpx: boolean): Promise<SmokeContext> {
  const model = await loadModel(root)
  const skills = model.config.skills
  return {
    root,
    version: model.version,
    mcpUrl: model.mcpUrl,
    bare: skills.map((s) => s.name),
    prefixed: skills.map((s) => skillName(s.name, "prefixed")),
    implicit: skills.filter((s) => !s.explicitOnly).map((s) => s.name),
    commands: skills.filter((s) => s.geminiCommand).map((s) => `${s.name}.toml`),
    cli: cliResolver(root, viaNpx),
  }
}

// npx would otherwise download into each throwaway home.
export function shareNpmCache() {
  if (!process.env.NPM_CONFIG_CACHE)
    process.env.NPM_CONFIG_CACHE = execFileSync("npm", ["config", "get", "cache"], {
      encoding: "utf8",
      shell: process.platform === "win32",
    }).trim()
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { "via-npx": { type: "boolean" } } })
  const names = positionals.length ? positionals : Object.keys(HOSTS)
  const unknown = names.filter((n) => !HOSTS[n])
  if (unknown.length) {
    console.error(`unknown host(s): ${unknown.join(", ")}; choose from ${Object.keys(HOSTS).join(", ")}`)
    process.exit(2)
  }
  const viaNpx = values["via-npx"] ?? false
  if (viaNpx) shareNpmCache()
  const ctx = await smokeContext(resolve(import.meta.dirname, "..", ".."), viaNpx)
  let failed = 0
  for (const name of names) {
    try {
      await HOSTS[name](ctx)
      console.log(`ok    ${name}`)
    } catch (e) {
      failed++
      console.log(`FAIL  ${name}: ${(e as Error).message}`)
    }
  }
  process.exit(failed ? 1 : 0)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) await main()

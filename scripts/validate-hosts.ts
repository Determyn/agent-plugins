// npm run validate:hosts [-- --via-npx]: every host's own validator on the generated packages.
// Stops at the first failure.
import { readdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { expectSet, host, withHost, type HostCli, type SmokeContext } from "./smoke/lib.ts"
import { shareNpmCache, smokeContext } from "./smoke/run.ts"

const SHARED_COPIES = ["skills", "plugins/codex/determyn/skills", "plugins/copilot/determyn/skills", "plugins/cursor/determyn/skills", "plugins/gemini-agent/determyn/skills"]

async function main() {
  const { values } = parseArgs({ options: { "via-npx": { type: "boolean" } } })
  const viaNpx = values["via-npx"] ?? false
  if (viaNpx) shareNpmCache()
  const root = resolve(import.meta.dirname, "..")
  const ctx = await smokeContext(root, viaNpx)
  const steps: [HostCli, string[], string][] = [
    ["claude", ["plugin", "validate", "--strict", "--profile", "directory", "plugins/claude/determyn"], "Validation passed"],
    ["claude", ["plugin", "validate", "--strict", "."], "Validation passed"],
    ["agy", ["plugin", "validate", "--strict", "plugins/antigravity/determyn"], "Validation passed"],
    ["agy", ["plugin", "validate", "--strict", "plugins/gemini-agent/determyn"], "Validation passed"],
    ["gemini", ["extensions", "validate", "."], "successfully validated"],
    ["mcp-publisher", ["validate", "server.json"], ""],
  ]
  for (const dir of SHARED_COPIES)
    for (const skill of readdirSync(join(root, dir)).sort()) steps.push(["skills-ref", ["validate", `${dir}/${skill}`], ""])
  await withHost("validate", async (run) => {
    for (const [name, args, expected] of steps) {
      const out = host(ctx, run, name)(args, { cwd: root, merge: true })
      if (expected && !out.includes(expected)) throw new Error(`${name} ${args.join(" ")}: no "${expected}" in\n${out}`)
      console.log(`ok    ${name} ${args.join(" ")}`)
    }
    // npx skills offers exactly the root determyn* skills, never the Claude package's bare copies.
    const listed = host(ctx, run, "skills")(["add", root, "--list"], { cwd: root, merge: true })
    const names = [...listed.replace(/\u001b\[[0-9;]*m/g, "").matchAll(/^│\s{4}(\S+)\s*$/gm)].map((m) => m[1])
    expectSet(names, ctx.prefixed, "npx skills add --list")
    console.log("ok    skills add --list")
  })
}

try {
  await main()
} catch (e) {
  console.error(`FAIL  ${(e as Error).message}`)
  process.exit(1)
}

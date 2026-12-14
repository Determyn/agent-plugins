import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { lintSkills } from "./checks/lint-skills.ts"
import { denylistProblem, readDenylist, scanHistory, scanRepo, type Finding } from "./checks/public-safety.ts"
import { checkSchemas } from "./checks/schemas.ts"
import { checkVersion } from "./checks/version.ts"
import { loadConfig } from "./config.ts"
import { checkFiles, writeFiles } from "./files.ts"
import { pack } from "./pack.ts"
import { formatIssue } from "./issues.ts"
import { generateAll } from "./generate.ts"
import { devUrlProblem, loadModel } from "./model.ts"

const ROOT = resolve(import.meta.dirname, "..")
const DEV_DIR = "dev-build"

type Command = (args: string[]) => Promise<number>

const commands: Record<string, Command> = {
  async generate(args) {
    const { values } = parseArgs({ args, options: { check: { type: "boolean" }, dev: { type: "boolean" } } })
    if (values.dev) {
      if (values.check) {
        console.error("generate: --dev never runs --check")
        return 1
      }
      const url = process.env.DETERMYN_DEV_MCP_URL
      const problem = devUrlProblem(url)
      if (problem) {
        console.error(`generate --dev: ${problem}`)
        return 1
      }
      const model = await loadModel(ROOT, { devMcpUrl: url })
      const files = generateAll(model)
      files.set("LICENSE", model.license)
      const out = join(ROOT, DEV_DIR)
      rmSync(out, { recursive: true, force: true })
      for (const [path, content] of files) {
        mkdirSync(dirname(join(out, path)), { recursive: true })
        writeFileSync(join(out, path), content)
      }
      for (const n of model.notices) console.log(`note  ${n}`)
      console.log(`wrote ${files.size} files to ${DEV_DIR}/ (${model.marketplaceName} ${model.version})`)
      return 0
    }
    const model = await loadModel(ROOT)
    const files = generateAll(model)
    for (const n of model.notices) console.log(`note  ${n}`)
    if (values.check) {
      const drift = checkFiles(ROOT, files)
      for (const d of drift) console.log(`${d.kind}  ${d.path}`)
      if (drift.length) {
        console.error("generated files are stale: run npm run generate")
        return 1
      }
      return 0
    }
    const { written, deleted } = writeFiles(ROOT, files)
    console.log(`generated ${files.size} files: ${written} written, ${deleted} deleted`)
    return 0
  },
  async lint() {
    const model = await loadModel(ROOT)
    const issues = lintSkills(model, generateAll(model), { root: ROOT })
    for (const issue of issues) console.log(formatIssue(issue))
    return issues.length ? 1 : 0
  },
  async public(args) {
    const { values } = parseArgs({ args, options: { history: { type: "string" }, denylist: { type: "string" } } })
    const config = await loadConfig(ROOT)
    const opts = { emails: [config.author.email, config.links.securityEmail], extra: [] as RegExp[] }
    if (values.denylist) {
      const problem = denylistProblem(ROOT, values.denylist)
      if (problem) {
        console.error(`public: ${problem}`)
        return 1
      }
      opts.extra = readDenylist(values.denylist)
    }
    const findings: Finding[] = [...scanRepo(ROOT, opts), ...(values.history ? scanHistory(ROOT, values.history, opts) : [])]
    for (const f of findings) console.log(`${f.path}:${f.line}  ${f.rule}  ${f.match}`)
    return findings.length ? 1 : 0
  },
  async version(args) {
    const { values } = parseArgs({ args, options: { base: { type: "string" } } })
    if (!values.base) {
      console.error("usage: version --base <ref>")
      return 2
    }
    const problems = checkVersion(ROOT, values.base)
    for (const p of problems) console.log(p)
    return problems.length ? 1 : 0
  },
  async pack() {
    for (const path of pack(ROOT, join(ROOT, "dist"))) console.log(`packed ${path}`)
    return 0
  },
  async schemas() {
    const issues = checkSchemas(generateAll(await loadModel(ROOT)))
    for (const issue of issues) console.log(formatIssue(issue))
    return issues.length ? 1 : 0
  },
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  const run = command ? commands[command] : undefined
  if (!run) {
    console.error(`usage: cli.ts <${Object.keys(commands).join("|")}> [options]`)
    process.exit(2)
  }
  try {
    process.exit(await run(args))
  } catch (e) {
    console.error(`${command}: ${(e as Error).message}`)
    process.exit(1)
  }
}

await main()

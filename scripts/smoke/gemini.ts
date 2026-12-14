import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { expectThat, host, withHost, type SmokeContext } from "./lib.ts"

export async function smokeGemini(ctx: SmokeContext) {
  await withHost("gemini", async (run) => {
    // A clone holds what users get: tracked files only, no node_modules.
    const source = join(run.home, "source")
    execFileSync("git", ["clone", "-q", ctx.root, source])
    const gemini = host(ctx, run, "gemini")
    // "y" answers the folder-trust prompt. On Windows a libuv assertion can follow a good
    // install, so the result is checked, not the exit code.
    gemini(["extensions", "install", source, "--consent"], { input: "y\n", allowFailure: true })
    const list = gemini(["extensions", "list"], { allowFailure: true, merge: true })
    const fail = (what: string) => `Gemini CLI: ${what}\n${list}`
    expectThat(list.includes(`determyn (${ctx.version})`), fail(`no "determyn (${ctx.version})"`))
    expectThat(list.includes("GEMINI.md"), fail("GEMINI.md isn't a context file"))
    expectThat(/MCP servers?:[\s\S]*determyn/i.test(list), fail("no determyn MCP server"))
    for (const name of ctx.prefixed) expectThat(list.includes(name), fail(`skill ${name} missing`))
    const installed = join(run.home, ".gemini", "extensions", "determyn", "commands", "determyn")
    for (const file of ctx.commands) expectThat(existsSync(join(installed, file)), `Gemini CLI: command ${file} not installed`)
  })
}

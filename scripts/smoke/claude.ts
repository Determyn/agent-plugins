import { expectSet, expectThat, host, withHost, type SmokeContext } from "./lib.ts"

export async function smokeClaude(ctx: SmokeContext) {
  await withHost("claude", async (run) => {
    const claude = host(ctx, run, "claude")
    claude(["plugin", "marketplace", "add", ctx.root])
    claude(["plugin", "install", "determyn@determyn"])
    const details = claude(["plugin", "details", "determyn@determyn"])
    const skills = /Skills \((\d+)\)\s+(.+)/.exec(details)
    expectThat(!!skills, `claude plugin details has no Skills line:\n${details}`)
    expectSet(skills![2].split(",").map((s) => s.trim()), ctx.bare, "Claude Code skills")
    const list = JSON.parse(claude(["plugin", "list", "--json"]))
    const entry = list.find((p: { id: string }) => p.id === "determyn@determyn")
    expectThat(entry?.version === ctx.version, `Claude Code version ${entry?.version}, wanted ${ctx.version}`)
    const server = entry?.mcpServers?.determyn
    expectThat(server?.type === "http" && server?.url === ctx.mcpUrl, `Claude Code server ${JSON.stringify(server)}`)
  })
}

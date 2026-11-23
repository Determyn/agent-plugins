import { expectThat, host, withHost, type SmokeContext } from "./lib.ts"

export async function smokeCodex(ctx: SmokeContext) {
  await withHost("codex", async (run) => {
    const codex = host(ctx, run, "codex")
    codex(["plugin", "marketplace", "add", ctx.root, "--json"])
    const added = JSON.parse(codex(["plugin", "add", "determyn@determyn", "--json"]))
    expectThat(added.version === ctx.version, `Codex installed ${added.version}, wanted ${ctx.version}`)
    const servers = JSON.parse(codex(["mcp", "list", "--json"]))
    const server = servers.find((s: { name: string }) => s.name === "determyn")
    expectThat(server?.transport?.url === ctx.mcpUrl, `Codex server ${JSON.stringify(server?.transport)}`)
    const prompt = codex(["debug", "prompt-input"])
    for (const name of ctx.bare) {
      const listed = prompt.includes(`- determyn:${name}:`)
      expectThat(listed === ctx.implicit.includes(name), `Codex prompt ${listed ? "lists" : "lacks"} determyn:${name}`)
    }
  })
}

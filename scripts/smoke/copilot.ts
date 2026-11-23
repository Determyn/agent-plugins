import { expectSet, expectThat, host, withHost, type SmokeContext } from "./lib.ts"

export async function smokeCopilot(ctx: SmokeContext) {
  await withHost("copilot", async (run) => {
    const copilot = host(ctx, run, "copilot")
    copilot(["plugin", "marketplace", "add", ctx.root])
    copilot(["plugin", "install", "determyn@determyn"])
    const plugins = JSON.parse(copilot(["plugin", "list", "--json"]))
    const plugin = plugins.find((p: { name: string }) => p.name === "determyn")
    expectThat(plugin?.marketplace === "determyn" && plugin?.version === ctx.version, `Copilot plugin ${JSON.stringify(plugin)}`)
    // On Windows Copilot also lists skills it reads from the real home; only plugin skills count.
    const skills = JSON.parse(copilot(["skill", "list", "--json"])) as { name: string; source: string }[]
    expectSet(skills.filter((s) => s.source === "plugin").map((s) => s.name), ctx.bare, "Copilot plugin skills")
    const server = JSON.parse(copilot(["mcp", "list", "--json"])).mcpServers?.determyn
    expectThat(
      server?.type === "http" && server?.url === ctx.mcpUrl && server?.sourcePlugin === "determyn",
      `Copilot server ${JSON.stringify(server)}`,
    )
  })
}

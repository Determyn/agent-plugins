import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expectSet, expectThat, host, withHost, type SmokeContext } from "./lib.ts"

export async function smokeAgy(ctx: SmokeContext) {
  const packages: [string, string[]][] = [
    ["antigravity", ctx.bare],
    ["gemini-agent", ctx.prefixed],
  ]
  for (const [pkg, names] of packages)
    await withHost(`agy-${pkg}`, async (run) => {
      const agy = host(ctx, run, "agy")
      agy(["plugin", "install", join(ctx.root, "plugins", pkg, "determyn")])
      const list = JSON.parse(agy(["plugin", "list", "--json"])) as { name: string; version: string; path: string; skills: string[]; mcpServers: string[] }[]
      const entry = list.find((p) => p.name === "determyn")
      expectThat(entry?.version === ctx.version, `agy (${pkg}) version ${entry?.version}`)
      expectSet(entry!.skills, names, `agy (${pkg}) skills`)
      expectSet(entry!.mcpServers, ["determyn"], `agy (${pkg}) MCP servers`)
      const config = JSON.parse(readFileSync(join(entry!.path, "mcp_config.json"), "utf8"))
      expectThat(config.mcpServers?.determyn?.serverUrl === ctx.mcpUrl, `agy (${pkg}) serverUrl ${JSON.stringify(config)}`)
    })
}
